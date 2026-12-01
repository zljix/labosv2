import {sdStateReader} from '../../public/sd-card.mjs';
import type {SimulationFrame} from '../circuit/compile';
import type {SDState} from '../circuit/model';

export const dataSector=16383, controlSector=16382;
export const blockCriteria=[
  {id:'pocetno',description:'Prije prvog upisa pročitaj cijeli ciljni i susjedni blok.',maxPoints:2},
  {id:'zapis',description:'Upiši i ponovno pročitaj svih 512 bajtova uzorka u ciljnom bloku.',maxPoints:4},
  {id:'ponovni-rad',description:'U novoj sesiji pročitaj sačuvani uzorak i jednaki susjedni blok bez upisa.',maxPoints:4},
];
export interface BlockEvidence {
  beforeData:boolean;beforeControl:boolean;written:boolean;verified:boolean;
  restored:boolean;controlRead:boolean;unexpectedWrite:boolean;rows:string[];
}
export function hasPattern(bytes:ArrayLike<number>){
  return bytes.length===512&&Array.from(bytes).every((v,i)=>v===((i*7+19)&255));
}
export function blockScores(first:BlockEvidence,second?:BlockEvidence){
  const valid=!first.unexpectedWrite;
  return [valid&&first.beforeData&&first.beforeControl,valid&&first.verified,
    valid&&first.verified&&!!second?.restored&&second.controlRead&&!second.unexpectedWrite];
}
export function trackBlocks(id:string,initial:SDState|undefined,repeat:boolean){
  const read=sdStateReader(initial),before=read(dataSector),control=read(controlSector);
  const evidence:BlockEvidence={beforeData:false,beforeControl:false,written:false,verified:false,restored:false,controlRead:false,unexpectedWrite:false,rows:[]};
  let last=-1,anyWrite=false;
  return {evidence,observe(frame:SimulationFrame){
    const card=frame.sdCards?.[id];if(!card?.initialized||!card.powered||!card.inserted)return false;
    let changed=false;
    for(const t of card.transfers??[]){
      if(t.timeUs<=last)continue;last=t.timeUs;
      if(t.operation==='write'){anyWrite=true;if(t.lba!==dataSector||repeat)evidence.unexpectedWrite=true;}
      if(t.lba!==dataSector&&t.lba!==controlSector)continue;
      if(t.bytes.length!==512)continue;
      if(t.operation==='write'&&t.lba===dataSector){
        evidence.written=hasPattern(t.bytes);evidence.verified=false;
      }else if(t.operation==='read'){
        if(t.lba===controlSector&&t.bytes.every((v,i)=>v===control[i])){
          if(!anyWrite)evidence.beforeControl=true;
          evidence.controlRead=true;
        }
        if(t.lba===dataSector){
          if(!anyWrite&&t.bytes.every((v,i)=>v===before[i]))evidence.beforeData=true;
          if(hasPattern(t.bytes)){
            if(!repeat&&evidence.written)evidence.verified=true;
            if(repeat&&!anyWrite)evidence.restored=true;
          }
        }
      }
      if(evidence.rows.length<12)evidence.rows.push((t.timeUs/1000).toFixed(1)+' ms · '+(t.operation==='read'?'čitanje':'upis')+' · blok '+t.lba+' · 512 B · početak '+t.bytes.slice(0,8).map(v=>v.toString(16).padStart(2,'0')).join(' '));
      changed=true;
    }
    return changed;
  }};
}
export interface BlockRun {first:BlockEvidence;second?:BlockEvidence}
export function blockRows(run:BlockRun){
  return ['Prva sesija',...run.first.rows,...(run.second?['Nova sesija',...run.second.rows]:[]),
    ...blockCriteria.map((c,i)=>(blockScores(run.first,run.second)[i]?c.maxPoints:0)+'/'+c.maxPoints+' · '+c.description)];
}
