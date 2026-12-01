import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gradeJob} from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import {jobFor,compilerOptions} from './school-contract-fixture';
import type {Project} from '../src/project/model';
function input(code:string,target:string):Project {
  return JSON.parse(readFileSync('.build/school-catalog/'+code+'-'+target+'.json','utf8'));
}
function grade(code:string,p:Project,compile=false){
  const profile=registry.profiles.find(row=>row.taskKey==='izborni/'+code)!;
  return gradeJob(jobFor(p,profile),compile?compilerOptions():{root:process.cwd()});
}
test('OP-12 evaluates the catalogue OLED program and refuses a stale build',async()=>{
  const p=input('OP-12','s3-cpp');
  const r=await grade('OP-12',p);
  assert.equal(r.status,'evaluated',JSON.stringify(r));assert.equal(r.points,0);
  p.files['main.ino']+='\n// nova inačica';
  assert.equal((await grade('OP-12',p)).status,'unsupported');
});
test('OP-12 compiles and replays the overlap and its correction',{skip:!process.env.LAB_S3_TOOLCHAIN},async()=>{
  const p=input('OP-12','s3-cpp');
  p.files['main.ino']=p.files['main.ino'].replace(/oled.drawStr\(0, 10,[\s\S]*?oled.drawFrame\(100, 0, 28, 64\);/,
    'oled.setFontMode(1);\n    oled.drawPixel(0,0); oled.drawPixel(127,0);\n    oled.drawPixel(0,63); oled.drawPixel(127,63);\n    oled.drawStr(8,20,"LAB"); oled.drawStr(14,count % 2 ? 40 : 20,"BUS");');
  const r=await grade('OP-12',p,true);
  assert.equal(r.points,10,JSON.stringify(r));
  p.files['main.ino']=p.files['main.ino'].replace('count % 2 ? 40 : 20','20');
  assert.equal((await grade('OP-12',p,true)).points,6);
});
for(const target of ['micropython','s3-cpp','uno','nano']){
  test('OP-11 starter writes and reads back on '+target,async()=>{
    const r=await grade('OP-11',input('OP-11',target));
    assert.equal(r.status,'evaluated',JSON.stringify(r));assert.equal(r.points,4,JSON.stringify(r));
  });
}
test('OP-11 only awards persistence after a second, read-only session',async()=>{
  const p=input('OP-11','micropython');
  const body=p.files['main.py'].split('sd.writeblocks')[0]+
    'podatci = bytearray(512)\nkontrola = bytearray(512)\nsd.readblocks(16383, podatci)\nsd.readblocks(16382, kontrola)\nif podatci != uzorak:\n    sd.writeblocks(16383, uzorak)\n    sd.readblocks(16383, podatci)\n';
  p.files['main.py']=body;
  const r=await grade('OP-11',p);
  assert.equal(r.points,10,JSON.stringify(r));
  p.files['main.py']=body.replace('if podatci != uzorak:', 'if True:');
  assert.equal((await grade('OP-11',p)).points,6);
  p.files['main.py']=body+'sd.writeblocks(16382, uzorak)\n';
  assert.equal((await grade('OP-11',p)).points,0);
});
test('OP-10 measures two independent RTC rollovers and rejects a date written after midnight',async()=>{
  const p=input('OP-10','micropython');
  const source=p.files['main.py'].split('sat.set_datetime')[0];
  const body=['for year in (2023, 2024):','    sat.set_datetime(year, 2, 28, 3, 23, 59, 58)',
    '    for i in range(4):','        print(sat.datetime())','        sleep_ms(1000)',''].join('\n');
  p.files['main.py']=source+body;
  const r=await grade('OP-10',p);
  assert.equal(r.points,10,JSON.stringify(r));
  p.files['main.py']=source+body.replace('        print(sat.datetime())',
    '        if i == 2:\n            sat.set_datetime(year, 3 if year==2023 else 2, 1 if year==2023 else 29, 4, 0, 0, 0)\n        print(sat.datetime())');
  assert.equal((await grade('OP-10',p)).points,2);
});

for(const target of ['uno','nano']){
  test('OP-13 retained AHT10 grading for '+target,async()=>{
    const r=await grade('OP-13',input('OP-13',target));
    assert.equal(r.points,4,JSON.stringify(r));
  });
}
