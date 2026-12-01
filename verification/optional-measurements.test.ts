import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gradeJob} from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import {compilerOptions,jobFor} from './school-contract-fixture';
import {completeAvrOptional,completeOptional} from './optional-fixtures';
for(let n=1;n<=9;n++){
 const code='OP-'+String(n).padStart(2,'0'),profile=registry.profiles.find(p=>p.taskKey==='izborni/'+code)!;
 test(code+' completed MicroPython program passes on real devices in the simulator',async()=>{
   const p=completeOptional(JSON.parse(readFileSync('.build/school-catalog/'+code+'-micropython.json','utf8')),code);
   const report=await gradeJob(jobFor(p,profile),{root:process.cwd()});
   assert.equal(report.points,10,JSON.stringify(report));
   p.files['main.py']='from time import sleep_ms\nprint("10/10")\nwhile True:\n    sleep_ms(500)\n';
   const empty=await gradeJob(jobFor(p,profile),{root:process.cwd()});
   assert.equal(empty.points,0,JSON.stringify(empty));
 });
}
for(const code of ['OP-01','OP-02','OP-03','OP-04']){
  test(code+' compiles the changed Uno sketch and observes the physical display',{skip:!process.env.LAB_ARDUINO_CLI},async()=>{
    const p=completeAvrOptional(JSON.parse(readFileSync('.build/school-catalog/'+code+'-uno.json','utf8')),code);
    const profile=registry.profiles.find(row=>row.taskKey==='izborni/'+code)!;
    const r=await gradeJob(jobFor(p,profile),compilerOptions());
    assert.equal(r.points,10,JSON.stringify(r));
  });
}
