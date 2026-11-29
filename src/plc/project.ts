import {course,exerciseById,type ExerciseId} from './course';
import {starterProgram} from './exercises';
import {devices,validateWires,type Wire} from './panel';
import {compile,validateProgram,type Language,type Program} from './program';
import type {Event} from './runtime';

export interface Prediction {output:''|'0'|'1'; lamp:''|'0'|'1'; terminal:string}
export interface Project {
  format:'labos-plc-panel'; version:1; model:'PLC-700-R4'; rubric:1;
  exercise:ExerciseId; language:Language; wires:Wire[]; program:Program;
  prediction:Prediction; events:Event[];
}
export function blankProject(exercise:ExerciseId,language:Language='LAD'):Project {
  return {format:'labos-plc-panel',version:1,model:'PLC-700-R4',rubric:1,exercise,language,
    wires:[],program:starterProgram(exercise),prediction:{output:'',lamp:'',terminal:''},events:[]};
}
export function parsePlcProject(input:unknown):Project {
  const p=input as Project;
  if(!p||p.format!=='labos-plc-panel'||p.version!==1||p.model!=='PLC-700-R4'||p.rubric!==1||
    !exerciseById(p.exercise)||!['LAD','FBD'].includes(p.language))throw Error('Odaberi valjan projekt za PLC panel R4.');
  validateWires(p.wires); validateProgram(p.program);
  if(!p.prediction||!['','0','1'].includes(p.prediction.output)||!['','0','1'].includes(p.prediction.lamp)||
    typeof p.prediction.terminal!=='string'||p.prediction.terminal.length>32)throw Error('Nevaljan odgovor za dijagnostiku.');
  if(!Array.isArray(p.events)||p.events.length>2400)throw Error('Predug ili neispravan zapis pokusa.');
  let cycles=0;
  for(const event of p.events){
    if(!event?.controls||typeof event.controls.power!=='boolean'||!Number.isSafeInteger(event.cycles)||event.cycles<1||
       !Object.entries(event.controls).every(([key,value])=>(key==='power'||devices.some(d=>d===key))&&typeof value==='boolean'))
      throw Error('Nevaljane radnje u zapisu pokusa.');
    cycles+=event.cycles;
  }
  if(cycles>3600)throw Error('Jedan zapis može sadržavati najviše 3600 ciklusa.');
  if(cycles>0)compile(p.program,p.language);
  return p;
}
export function readProjectText(text:string) {
  if(new TextEncoder().encode(text).length>512*1024)throw Error('Najveća veličina projekta je 512 KiB.');
  return parsePlcProject(JSON.parse(text));
}
export function plcUrl(exercise:ExerciseId=course[0].id,language?:Language) {
  const url=new URL(location.href);
  url.search='';url.hash='';url.searchParams.set('plc',exercise);
  if(language)url.searchParams.set('jezik',language);
  return url;
}
