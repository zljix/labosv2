import type {SimulationConfig} from '../../circuit/compile';
import {all,type Trial} from './types';

export function climateTrial(c:SimulationConfig,probe:boolean,seed:number):Trial{
  const devices=probe?c.oneWireDevices:c.timedSensors;
  const temps=probe?[22.5,26,seed%2?17.5:19.5]:[24,seed%2?22.6:23.4,29.3];
  const humid=[50,61.4,48.7];let stage=0,start=0,lastMs=0;
  let readings=new Map<string,{t:number;h:number;time:number}>();
  let invalid=false,romCommand=false;
  return {duration:probe?5300:4900,stages:temps.map((t,i)=>({label:probe?(i===1?'Pogrešan CRC':'Valjani CRC')+' · '+t+' °C':t+' °C · '+humid[i]+' % RH',
    inputs:devices.map(d=>({component:d.id,temperature:t,...(probe?{oneWireFault:i===1?'crc' as const:'none' as const}:{humidity:humid[i]})}))})),
    observe(f){if(stage>=3)return;lastMs=f.timeMs;
      if(probe){
        const d=f.oneWireDevices?.[devices[0].id];if(!d?.powered)return;
        romCommand ||= d.trace.some(e=>e.operation==='rom-command'&&[0xf0,0x33,0x55].includes(Number(e.value)));
        for(const m of d.readings??[]){
          if(m.timeUs/1000<start||!m.sample||m.busy||m.convertedAtUs<start*1000)continue;
          if(!m.valid){invalid=true;continue;}
          if(Math.abs(m.temperature-temps[stage])<.1)readings.set(d.rom.toUpperCase(),{t:m.temperature,h:0,time:m.timeUs/1000});
        }
      }else for(const item of c.timedSensors){
        const d=f.timedSensors?.[item.id],end=d?.trace.at(-1);if(!d?.powered||!end||!d.sample||d.trace.length!==84)continue;
        const time=(end.atUs+end.durationUs)/1000;if(time<start||time>f.timeMs)continue;
        const b=d.bytes;if(b.length!==5||((b[0]+b[1]+b[2]+b[3])&255)!==b[4])continue;
        const k=item.kind.toUpperCase(),t=k==='DHT11'?b[2]:((b[2]&127)*256+b[3])*(b[2]&128?-1:1)/10,h=k==='DHT11'?b[0]:(256*b[0]+b[1])/10;
        if(Math.abs(t-(k==='DHT11'?Math.round(temps[stage]):temps[stage]))<.06&&Math.abs(h-(k==='DHT11'?Math.round(humid[stage]):humid[stage]))<.06)readings.set(k,{t,h,time});
      }
    },
    finish(i,lines){
      const samples=[...readings].filter(([key,r])=>lines.some(s=>{
        if(!s.toUpperCase().includes(key))return false;
        const t=/\bT\s*=\s*(-?[\d.]+)/i.exec(s),h=/\bRH\s*=\s*([\d.]+)/i.exec(s);
        return !!t&&Math.abs(+t[1]-r.t)<.11&&(probe||!!h&&Math.abs(+h[1]-r.h)<.11);
      }));
      const fault=probe&&i===1;
      const errorIndex=lines.findIndex(s=>/nevaljan|crc|error|pogre|invalid/i.test(s));
      const reportedAfterError=errorIndex>=0&&lines.slice(errorIndex).some(s=>/\bT\s*=\s*-?\d/i.test(s));
      const passed=fault?invalid&&!reportedAfterError&&lines.some(s=>/nevaljan|crc|error|pogre|invalid/i.test(s)&&!/\bT\s*=\s*\d/.test(s)):
        samples.length===devices.length&&(!probe||romCommand);
      const detail=fault?(passed?'Primljen je nevaljan CRC i program je prijavio pogrešku.':'Nedostaje nevaljano čitanje ili dojava programa.'):
        samples.map(([k,r])=>k+' · '+Math.round(r.time)+' ms · '+r.t+' °C'+(probe?'':' · '+r.h+' % RH')).join('\n')||'Nema podudarnog čitanja i ispisa.';
      stage++;start=lastMs+.001;readings=new Map();invalid=romCommand=false;
      return {passed,detail};
    },scores:s=>[all(s,0),all(s,1),all(s,0,1,2)]};
}
