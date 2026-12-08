import {definitions,type WorkshopId,type Row,type RowView,type Slot} from './definitions';
import type {PathId} from '../catalog';

export const slots:Slot[]=['A','B','N'];
export const titles:Record<Slot,string>={A:'Pokus A',B:'Pokus B',N:'Neovisna provjera'};
export type Capture={source:string; rows:RowView[]};
export type WorkshopWork={
  version:1; source:string; prediction:string; captures:Partial<Record<Slot,Capture>>;
  pairA:string; pairB:string; selected:number|null;
};
export function emptyWork(id:WorkshopId):WorkshopWork {
  return {version:1,source:definitions[id].initial,prediction:'',captures:{},pairA:'',pairB:'',selected:null};
}
export function readWork(id:WorkshopId,value:unknown):WorkshopWork {
  if(value===undefined)return emptyWork(id);
  const x=value as WorkshopWork;
  const text=(s:unknown,n:number)=>typeof s==='string' && s.length<=n;
  const validSource=(s:unknown)=>text(s,12000) && (!definitions[id].choices || definitions[id].choices!.includes(s as string));
  if(!x || x.version!==1 || !validSource(x.source) || !text(x.prediction,300) || !text(x.pairA,300) || !text(x.pairB,300) ||
     (x.selected!==null && (!Number.isInteger(x.selected)||x.selected<0||x.selected>=100)) || !x.captures || typeof x.captures!=='object' || Array.isArray(x.captures))
    throw Error('Nevaljan rad IoT radionice.');
  const result={...emptyWork(id),source:x.source,prediction:x.prediction,pairA:x.pairA,pairB:x.pairB,selected:x.selected};
  for(const slot of slots){
    const c=x.captures[slot];if(c===undefined)continue;
    if(!c||!validSource(c.source)||!Array.isArray(c.rows)||c.rows.length>100||!c.rows.every(r=>r && text(r.label,180)&&text(r.input,12000)&&text(r.value,12000)))throw Error('Oštećen zapis pokusa '+slot+'.');
    result.captures[slot]={source:c.source,rows:c.rows.map(({label,input,value})=>({label,input,value}))};
  }
  return result;
}
export function seedFor(path:PathId,slot:Slot) {return slot==='N'?(path==='iot2'?1:2):0;}
export type Replay=(id:WorkshopId,source:string,seed:number)=>Promise<Row[]>;
const sameAnswer=(a:string,b:string)=>a.trim().toLocaleLowerCase('hr').replace(/(\d),(\d)/g,'$1.$2')===b.trim().toLocaleLowerCase('hr').replace(/(\d),(\d)/g,'$1.$2');
export function firstEvidenceRow(a:RowView[],b:RowView[]):number {
  const differs=(r:RowView,i:number)=>b[i] && r.label===b[i].label && r.value!==b[i].value;
  const detail=a.findIndex((r,i)=>i>0 && differs(r,i));
  return detail>=0?detail:a.findIndex(differs);
}
export async function assessWork(id:WorkshopId,path:PathId,w:WorkshopWork,run:Replay,probe?:number) {
  const {A,B,N}=w.captures;
  const a=A && A.source===definitions[id].initial ? await run(id,A.source,0) : [];
  const changed=Boolean(B && B.source.trim()!==definitions[id].initial.trim() && B.source===w.source);
  const b=B && changed ? await run(id,B.source,0):[];
  const n=N && N.source===B?.source && changed ? await run(id,N.source,seedFor(path,'N')):[];
  const independent=probe && n.length ? await run(id,N!.source,probe):n;
  const allPass=(g:number)=>[b,n,independent].every(rows=>rows.some(r=>r.group===g)&&rows.filter(r=>r.group===g).every(r=>r.pass));
  const first=firstEvidenceRow(a,b);
  if (/^(U|PLC)/.test(id)) return [!!a.length && sameAnswer(w.prediction,a[0].value), allPass(1), allPass(2), changed && !!b.length && !!n.length, first>=0 && w.selected===first && sameAnswer(w.pairA,a[0].value) && sameAnswer(w.pairB,b[0].value)];
  return [!!a.length && sameAnswer(w.prediction,a[0].value),!!a.length,allPass(1),allPass(2),
    changed,!!a.length && !!b.length && !!n.length,!!a.length && !!b.length && sameAnswer(w.pairA,a[0].value)&&sameAnswer(w.pairB,b[0].value),
    first>=0 && w.selected===first];
}
export function exportWork(id:WorkshopId,w:WorkshopWork) {
  const lines=[definitions[id].question,'Predviđanje · '+w.prediction,'Očitana vrijednost A / B · '+w.pairA+' / '+w.pairB,
    'Prvi različiti redak · '+(w.selected===null?'—':w.selected+1)];
  for(const slot of slots){
    const c=w.captures[slot];if(!c)continue;
    lines.push(titles[slot],c.source,...c.rows.map((r,i)=>(i+1)+'. '+r.label+' | '+r.input+' | '+r.value));
  }
  return lines;
}
