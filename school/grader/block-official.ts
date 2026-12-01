import {blockScores,controlSector,dataSector,type BlockEvidence} from '../../src/radni-listovi/blockCheck';
import type {SDState} from '../../src/circuit/model';

// The first card is a private copy. Supply the second run with the recorded
// media only after a full readback and after ruling out writes to other sectors.
export function trialCard(seed:string):SDState{
  const offset=parseInt(seed.slice(0,2),16);
  const block=(salt:number)=>Buffer.from(Array.from({length:512},(_,i)=>(i+offset+salt)&255)).toString('base64');
  return {version:1,blocks:[[controlSector,block(33)],[dataSector,block(97)]]};
}
export function joinBlockRuns(report:any,repeat:any,profile:any){
  const first:BlockEvidence|undefined=report.samples?.[0]?.evidence;
  const second:BlockEvidence|undefined=repeat?.samples?.[0]?.evidence;
  const passed=first?blockScores(first,second):[];
  const criteria=profile.criteria.map((c:any,i:number)=>({...c,passed:!!passed[i],points:passed[i]?c.maxPoints:0,explanation:passed[i]?'Potvrđeno izvođenjem.':'Još nije potvrđeno.'}));
  // A captured card is an internal handoff, never part of a pupil's grade report.
  return {...report,status:repeat?.status==='program_error'?'program_error':report.status,
    message:repeat?.status==='program_error'?repeat.message:report.message,
    samples:[first,second].filter(Boolean),criteria,points:criteria.reduce((n:number,c:any)=>n+c.points,0)};
}
