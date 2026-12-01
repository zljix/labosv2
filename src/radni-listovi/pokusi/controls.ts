import type {SimulationConfig} from '../../circuit/compile';
import {all,type Trial} from './types';
import {decodeNEC} from './nec';

export function infraredTrial(c:SimulationConfig,seed:number):Trial{
  const remote=c.irRemotes[0],rx=c.irReceivers[0],address=19+(seed%5),command=69+(seed%3);
  const holds=[-1,0,220,0,0];let edges=new Map<number,{timeUs:number;level:number}>(),after=0,last=0;
  return {duration:1000,stages:holds.map((h,i)=>({label:h<0?'Mirovanje':h?'Držanje 220 ms':'Kratki pritisak '+i,
    inputs:h<0?[]:[{component:remote.id,irAddress:address,irCommand:command,irHoldMs:h,irPress:i,irFault:'none'}]})),
    observe(f){last=f.timeMs;const device=f.infrared?.[rx.id];if(!device?.powered)return;
      for(const edge of device.trace)if(edge.timeUs>=after&&edges.size<1500)edges.set(edge.timeUs,edge);
    },
    finish(i,lines){
      const frames=decodeNEC([...edges.values()].sort((a,b)=>a.timeUs-b.timeUs));
      const decoded=lines.flatMap(s=>{const m=/\bNEC A=(\d+) C=(\d+) R=([01])/.exec(s);return m?[[+m[1],+m[2],+m[3]]]:[];});
      const want=holds[i]<0?0:1+Math.floor(holds[i]/110);
      const passed=frames.length===want&&decoded.length===want&&frames.every((v,n)=>v.repeat===(n>0)&&(n>0||v.address===address&&v.command===command))
        &&decoded.every(([a,k,r],n)=>a===address&&k===command&&r===Number(n>0));
      edges=new Map();after=last*1000+.01;
      return {passed,detail:frames.length?'Izlaz prijamnika: '+frames.map(v=>Math.round(v.timeUs/1000)+' ms '+(v.repeat?'ponavljanje':'A='+v.address+' C='+v.command)).join(', ')+' · program je prijavio '+decoded.length+' okvira.':'Prijamnik bez potpunog okvira.'};
    },scores:s=>[all(s,0,1),all(s,2),all(s,3,4)]};
}
export function encoderTrial(c:SimulationConfig):Trial{
  const encoder=c.encoders[0],led=c.leds[0],origin=encoder.encoderPosition??0;
  const steps=[0,1,0,10,11,-9,-10];const duties=[50,55,50,100,100,0,0];
  const driverNets=new Set([led.a]);
  for(let n=0;n<c.resistors.length;n++)for(const r of c.resistors){
    if(driverNets.has(r.a))driverNets.add(r.b);
    else if(driverNets.has(r.b))driverNets.add(r.a);
  }
  const pins=c.gpios.filter(p=>driverNets.has(p.net));
  let pos:number|undefined,duty:number|undefined,current=0;
  return {duration:2100,stages:steps.map(s=>({label:'Položaj '+(origin+s),inputs:[{component:encoder.id,encoderPosition:origin+s,encoderBounce:false}]})),
    observe(f){const d=f.encoders?.[encoder.id];if(!d?.powered||d.busy){pos=duty=undefined;return;}
      pos=d.position;current=f.leds?.[led.id]?.currentMa??0;
      const p=pins.map(pin=>f.gpios[pin.pin]).find(p=>p&&['PWM','OUT'].includes(p.mode));
      duty=p?.mode==='PWM'?100*Number(p.duty)/65535:p?.mode==='OUT'?100*Number(p.level):undefined;},
    finish(i){const passed=pos===origin+steps[i]&&duty!==undefined&&Math.abs(duty-duties[i])<=1.5&&(duties[i]===0?current<.05:current>.1);
      return {passed,detail:'Enkoder '+(pos??'—')+' · izmjereni radni omjer '+(duty?.toFixed(1)??'—')+' % · '+current.toFixed(2)+' mA'};},
    scores:s=>[all(s,0,1,2),all(s,3,4),all(s,5,6)]};
}
