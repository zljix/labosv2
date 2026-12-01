import {resolve} from 'node:path';
import type {Project} from '../../src/project/model';
import {assessLoop} from '../../public/loop-worksheet.mjs';
import {sandboxCommand,runSandbox} from './sandbox.mjs';

export async function gradeLoop(project:Project, root:string, timeoutMs = 5000) {
  async function replay(kind:'loop-a'|'loop-c') {
    try {
      return await runSandbox(sandboxCommand(root,resolve(root,'.build/school-grader/worksheet-child.mjs'),
        {bounded:true}), {kind,document:project}, Math.min(timeoutMs,5000));
    } catch (e) {
      // A non-terminating exercise consumes only its own attempt. C still gets a fresh interpreter.
      if (['EXECUTION_LIMIT','OUTPUT_LIMIT'].includes((e as any).code)) return undefined;
      throw e;
    }
  }
  try {
    const a = await replay('loop-a');
    const c = await replay('loop-c');
    const criteria = assessLoop(a,project.files['op15-tumacenje.txt'],c);
    return {status:'evaluated',criteria,points:criteria.reduce((n,r)=>n+r.points,0),maxPoints:10,
      message:'Provjereni su ispis, programsko čekanje, tumačenje prekida i novo izvođenje.'};
  } catch {
    return {status:'technical_error',points:null,message:'Školski provjeravač nije mogao dovršiti provjeru pokusa.'};
  }
}
