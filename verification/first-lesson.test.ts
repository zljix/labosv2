import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
import { compileS3 } from '../scripts/s3-compile.mjs';
import { assessNative } from '../src/grading/pilotNative';
import { replay, step } from '../src/grading/replay';
import { runTrial } from '../src/grading/runTrial';
import { captureFirst, evidenceFile, firstEvidence, firstReportLines, switchPart } from '../src/dvosati/firstLesson';
import { wordLines } from '../src/grade4/report';
import { gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { jobFor } from './school-contract-fixture';
import { starter } from './dvosati-fixture';
import { schoolYearCoverage, yearCoverageCsv } from '../scripts/year-school-coverage';
import { parseProject, type Project } from '../src/project/model';
const resources = {load:loadMicroPython, machine:readFileSync('public/machine.py','utf8')};

test('238 active simulator slots map to actual assignable keys for the correct subject', () => {
  const catalog=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8'));
  const rows=schoolYearCoverage(catalog.entries);
  assert.deepEqual([...new Set(rows.map(r=>r[0]))].map(name=>rows.filter(r=>r[0]===name).length),[38,38,84,78]);
  assert.equal(new Set(rows.map(r=>r[0]+'/'+r[1])).size,238);
  assert.equal(new Set(rows.filter(r=>r[2]==='Z5.3').map(r=>r[13])).size,2);
  assert.deepEqual(rows.filter(r=>r[2]==='C1-01').map(r=>r[11]),['iot/C1-01','us/C1-01']);
  assert(rows.filter(r=>r[5]==='plc' && !/^PLC1[1-5]$/.test(String(r[2]))).every(r=>String(r[11]).startsWith('plc-r4/')));
  assert.equal(readFileSync('public/Pokrivenost_godisnjih_dvosata.csv','utf8'),yearCoverageCsv(catalog.entries));
});
for (const target of ['micropython','s3-cpp']) test('Both saved lessons resume and replay in '+target,
  {skip:target==='s3-cpp' && !process.env.LAB_WASM_CXX, timeout:120000}, async()=>{
  const p=starter('iot','C1-01',target);
  const compiled=new Map<string,any>();
  async function artifact(doc:Project) {
    if(target==='micropython') return;
    const source=doc.files[doc.entryFile];
    if(!compiled.has(source)) compiled.set(source,await compileS3(doc));
    return compiled.get(source);
  }
  async function record(doc:Project,i:number) {
    const sensor=doc.circuit.components.find(c=>c.kind==='ds18b20')!;
    const temp=i===1?25:28;
    const inputs=i?{[sensor.id]:{temperature:temp}}:{};
    const [stage]=await replay(doc,await artifact(doc),[step(4800,...(i?[{component:sensor.id,temperature:temp}]:[]))],resources);
    const files=captureFirst(doc,{runSource:doc,consoleText:stage.lines.map(l=>l.text).join('\n'),inputs},stage.frame,i);
    Object.assign(doc.files,files);
  }
  const score=(doc:Project,key='iot/C1-01')=>assessNative(key,doc,
    async trial=>runTrial(trial,await artifact(trial.project),31,resources),31,1);
  assert.equal((await score(p)).points,0);
  p.files[p.entryFile]=p.files[p.entryFile].replace('Pozdrav iz Labosa','Moja plocica');
  await record(p,0);
  const resumed=parseProject(JSON.parse(JSON.stringify(p)));
  assert.equal((await score(resumed)).points,4);
  Object.assign(resumed.files,switchPart(resumed));
  await record(resumed,1);
  assert.equal((await score(resumed)).points,7);
  await record(resumed,2);
  assert.equal((await score(resumed)).points,10);
  assert.equal((await score(resumed,'us/C1-01')).points,0);
  const word=strFromU8(unzipSync(wordLines(firstReportLines(resumed)))['word/document.xml']);
  for (const i of [0,1,2]) assert(word.includes(firstEvidence(resumed,i)));
  Object.assign(resumed.files,switchPart(resumed));
  assert.equal(resumed.files[resumed.entryFile],p.files[p.entryFile]);
  if(target==='micropython' && process.env.LAB_TEST_OFFICIAL_FIRST) {
    const profile=registry.profiles.find(r=>r.taskKey==='iot/C1-01')!;
    assert.equal((await gradeJob(jobFor(resumed,profile),{root:process.cwd()})).points,10);
  }
  resumed.files[evidenceFile(2)]=resumed.files[evidenceFile(1)];
  assert.equal((await score(resumed)).points,7);
});
