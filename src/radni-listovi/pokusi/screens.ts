import type {SimulationConfig} from '../../circuit/compile';
import type {Trial} from './types';
import {all} from './types';

export function segmentTrial(c:SimulationConfig,brightness:boolean):Trial {
  const id=c.tmDisplays[0].id;
  const bytes=brightness?[[0,0,0,127]]:[[0,0,0,63],[0,0,64,6],[111,111,111,111],[64,64,64,64]];
  const labels=brightness?Array.from({length:9},(_,i)=>i===8?'OFF':'Razina '+i):['0','−1','9999','10000 → četiri crtice'];
  let next=0,since=-1;
  const rows:string[]=[];
  return {duration:7000,stages:[{label:'Slijed prikaza',inputs:[]}],
    observe(f){
      if(next>=labels.length)return;
      const d=f.tmDisplays?.[id],wanted=bytes[brightness?0:next];
      const matches=d?.powered&&!d.errors&&d.received>0&&wanted.every((v,i)=>v===d.bytes[i])&&
        (brightness?(next===8?!d.on:d.on&&d.brightness===next):d.on);
      if(!matches){since=-1;return;}
      if(since<0)since=f.timeMs;
      if(f.timeMs-since<80)return;
      rows.push(labels[next]+' · '+Math.round(f.timeMs)+' ms · '+wanted.map(v=>v.toString(16).padStart(2,'0')).join(' ')+(brightness?' · naredba 0x'+((d.on?0x88:0x80)+d.brightness).toString(16):''));
      next++;since=-1;
    },finish:()=>({passed:next===labels.length,detail:rows.join('\n')||'Nije zabilježen traženi slijed.'}),
    scores:()=>brightness?[next>=1,next>=8,next===9]:[next>=2,next>=3,next===4]};
}
export function partialTrial(c:SimulationConfig):Trial {
  const id=c.spiDevices.find(d=>d.kind==='ili9341')!.id;
  const expected=[
    {w:240,h:320,x:0,y:0,color:0x001f},
    {w:8,h:6,x:20,y:30,color:0x07e0},
    {w:16,h:6,x:20,y:30,color:0xf800}];
  let next=0,lastWritten=0;const rows:string[]=[];
  return {duration:6500,stages:[{label:'Cijeli zaslon i dva prozora',inputs:[]}],observe(f){
    const d=f.tfts?.[id];if(!d?.powered||!d.on||!d.backlight||d.sleep||next>=3)return;
    const q=expected[next],area=q.w*q.h;
    if(d.written-lastWritten!==area||d.window.join(',')!==[q.x,q.y,q.x+q.w-1,q.y+q.h-1].join(','))return;
    if(d.pixels.length!==76800||!d.pixels.every((color,i)=>{const x=i%240,y=Math.floor(i/240);
      return color===(x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h?q.color:0x001f);}))return;
    rows.push(Math.round(f.timeMs)+' ms · ('+q.x+', '+q.y+') · '+q.w+' × '+q.h+' · '+area+' piksela · '+(2*area)+' podatkovnih bajtova');
    lastWritten=d.written;next++;
  },finish:()=>({passed:next===3,detail:rows.join('\n')||'Nema potvrđenog cijelog prikaza.'}),scores:()=>[next>=1,next>=2,next===3]};
}
export function pressureTrial(c:SimulationConfig,graph:boolean,seed:number):Trial {
  const sensor=graph?c.spiDevices.find(d=>d.kind==='bmp280_spi')!:c.i2cDevices.find(d=>d.kind==='bmp280')!;
  const panel=graph?c.spiDevices.find(d=>d.kind==='ili9341')!:c.i2cDevices.find(d=>d.kind==='lcd1602')!;
  const values=graph?[98000,seed%2?100000:101000,99000]:[101300,98000,100500];
  const temps=graph?[24,24,24]:[24,8,19];
  let stage=0,start=0,lastMs=0,detail='',measured=false;
  return {duration:graph?4000:3200,stages:values.map((pressure,i)=>({label:temps[i]+' °C · '+pressure/100+' hPa',inputs:[{component:sensor.id,temperature:temps[i],pressure}]})),
    observe(f){
      if(stage>=values.length)return;
      lastMs=f.timeMs;const pressure=values[stage],temp=temps[stage];
      const m=[...f.measurements].reverse().find(m=>m.component===sensor.id&&m.timeMs>=start&&Math.abs(Number(m.pressure)-pressure)<80&&Math.abs(Number(m.temperature)-temp)<0.2);
      if(!m)return;
      measured=true;
      if(graph){
        const d=f.tfts?.[panel.id],x=20+Math.round(pressure/100)-980;
        if(!d?.powered||!d.on||d.sleep||!d.backlight||!d.written)return;
        // The entire chart strip must contain exactly the new 3 × 3 marker.
        for(let y=98;y<=105;y++)for(let col=17;col<57;col++){
          if(d.pixels[y*240+col]!==((y>=100&&y<103&&col>=x&&col<x+3)?0xffe0:0))return;
        }
        detail='BMP280 '+sensor.id+' · '+Math.round(Number(m.pressure))+' Pa → '+panel.id+' · žuta točka ('+x+',100)';
      }else{
        const d=f.displays?.[panel.id],a=d?.lines?.[0],b=d?.lines?.[1];
        if(!d?.powered||!d.on||!a||!b)return;
        const t=/^T:\s*(-?\d+(?:\.\d+)?) C\s*$/.exec(a),p=/^P:\s*(\d+(?:\.\d+)?) hPa\s*$/.exec(b);
        if(t&&p&&Math.abs(+t[1]-Number(m.temperature))<.15&&Math.abs(+p[1]-Number(m.pressure)/100)<.25)
          detail='LCD |'+a+'| |'+b+'|';
      }
    },
    finish(){const sample={passed:!!detail,detail:(measured?'Očitanje potvrđeno. ':'Očitanje nedostaje. ')+(detail||'Prikaz nije potvrđen.')};stage++;start=lastMs+.001;measured=false;detail='';return sample;},
    scores:s=>[all(s,0),all(s,1),all(s,0,1,2)]};
}
