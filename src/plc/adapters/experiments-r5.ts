import { compile } from '../legacy/r4/program';
import { replayR5, traceR5 } from '../profiles/runtime-r5';
import type { R5Experiment, R5Project } from './versioned-project';
import { parseR5Project } from './versioned-project';

export function captureR5Experiment(p:R5Project,key:'A'|'B'):R5Project {
  if (!p.events.length) throw Error('Izvedi najmanje jedan ciklus prije spremanja pokusa.');
  const snapshot:R5Experiment={language:p.language,wires:structuredClone(p.wires),
    program:structuredClone(p.program),events:structuredClone(p.events)};
  const result=parseR5Project({...p,experiments:{...p.experiments,[key]:snapshot}});
  if(new TextEncoder().encode(JSON.stringify(result)).length>512*1024)
    throw Error('Rad s oba pokusa prelazi 512 KiB. Izvezi odvojene projekte ili skrati pokuse.');
  return result;
}
export function experimentTrace(experiment:R5Experiment){
  return replayR5(compile(experiment.program,experiment.language),experiment.wires,experiment.events).trace;
}
type Row=ReturnType<typeof traceR5>;
// Only physical/process signals are compared, not different LAD/FBD instruction identifiers.
function comparable(row:Row){
  return {ms:row.ms,inputs:Object.keys(row.inputs).sort().map(k=>[k,row.inputs[k]]),
    analog:row.analog,outputs:['Q1','Q2','Q3','Q4'].map(k=>!!row.outputs[k]),
    loads:['H1','H2','H3','BZ'].map(k=>!!row.loads[k]),count:row.count,
    branch:row.branchPowered,protection:row.protectionTripped};
}
export function firstR5Difference(a:Row[],b:Row[]){
  const n=Math.max(a.length,b.length);
  for(let i=0;i<n;i++)if(!a[i]||!b[i]||JSON.stringify(comparable(a[i]))!==JSON.stringify(comparable(b[i])))
    return {index:i,ms:(a[i]??b[i]).ms,a:a[i],b:b[i]};
  return undefined;
}
