import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fourthYear } from '../src/putanje/plan';
import { plcRequired } from '../src/grade4/catalog';
import { capture } from '../src/grade4/experiments';
import {iotPracticum} from '../src/grade4/iotPracticum';
import { fresh } from '../src/grade4/drafts';
import { documentOf, schoolDraft } from '../src/grade4/school';
import { locationModel } from '../src/grade4/web-source';
import { schoolYearCoverage } from '../scripts/year-school-coverage';
import registry from '../school/grader/profiles.json';
import { gradeJob, digest } from '../school/grader/official';
import { contractDigest, publishedRubric } from '../school/grader/contract';

const entries=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8')).entries;
test('all regular simulated lessons open the matching school starter and rubric',()=>{
  const rows=schoolYearCoverage(entries);
  for(const path of ['iot2','us2'] as const){
    const lessons=fourthYear(path).filter(l=>l.kind!=='postaja');
    assert.equal(lessons.length,path==='iot2'?84:78);
    assert.deepEqual(lessons.filter(l=>l.kind==='plc').map(l=>l.id),path==='iot2'?[]:[...plcRequired,'PLC11','PLC12','PLC13','PLC14','PLC15']);
    for(const l of lessons){
      const key=(l.kind==='plc'&&plcRequired.includes(l.id)?'plc-r4':path)+'/'+l.id;
      const entry=entries.find((e:any)=>e.key===key);
      assert(rows.some(r=>r[11]===key&&r[10]==='Zasebna dodjela'));
      if(l.kind==='plc'&&plcRequired.includes(l.id)){assert(entry.targets.includes('plc-choice'));continue;}
      assert.equal(entry.minutes,90);
      const d=schoolDraft(JSON.parse(readFileSync('.build/school-catalog/'+entry.templates.postaja4,'utf8')));
      assert.equal(d.path,path);assert.equal(d.unit,l.id);
      const profile=registry.profiles.find(p=>p.id===entry.gradingSupport.postaja4.profileId)!;
      assert.equal(profile.taskKey,key);
      assert.equal(profile.criteria.reduce((sum,c)=>sum+c.maxPoints,0),10);
    }
  }
});

async function scoreDraft(d:ReturnType<typeof fresh>){
  const profile=registry.profiles.find(p=>p.taskKey===d.path+'/'+d.unit)!;
  const rubric=publishedRubric(profile);
  const projectJson=JSON.stringify(documentOf(d,'document-test'));
  const result=await gradeJob({format:'labosv2-grading-job',version:2,jobId:3,attemptId:4,revision:2,
    profileId:profile.id,checkerVersion:profile.checkerVersion,target:'postaja4',taskKey:profile.taskKey,seed:'c1'.repeat(32),
    projectJson,snapshotHash:digest(projectJson),rubric,rubricHash:'1'.repeat(64),rubricDigest:contractDigest(rubric),
    contractHash:contractDigest(profile.contract)},{root:process.cwd()});
  assert.equal(result.status,'evaluated',JSON.stringify(result));return result.points;
}

test('I6.1 independently replays GET, POST and both reads, with no credit for a copied project alone',async()=>{
  const d=fresh('iot2','I6.1');d.model=locationModel;
  const score=()=>scoreDraft(d);
  assert.equal(await score(),0);
  d.request={metoda:'GET',putanja:'/mjerenja/2',tekst:''};d.experiments={A:capture(d)};
  assert.equal(await score(),3);
  d.request={metoda:'POST',putanja:'/mjerenja',tekst:JSON.stringify({uredaj:'P1',vrijednost:'31',jedinica:'°C',vrijeme:4311})};
  d.experiments.B=capture(d);assert.equal(await score(),3);
  d.request.tekst=d.request.tekst.replace('"31"','31');d.experiments.B=capture(d);assert.equal(await score(),10);
  d.request={metoda:'GET',putanja:'/mjerenja/999',tekst:''};d.experiments.A=capture(d);assert.equal(await score(),0);
});

test('I5.3 grades the learner’s ORM change on the migrated model',async()=>{
  const d=fresh('iot2','I5.3');d.model=locationModel;
  d.experiments={A:capture(d)};
  d.orm='const rep=baza.getRepository("Mjerenje");const red=await rep.findOneByOrFail({id:1});red.vrijednost+=2;await rep.save(red);return red;';
  d.experiments.B=capture(d);
  assert.equal(await scoreDraft(d),10);
});
test('both tracks grade the Z1.2 boundary using their own bound snapshots',async()=>{
  for(const path of ['iot2','us2'] as const){
    const d=fresh(path,'Z1.2');
    const inputs=[{x:265,y:100,dodir:true,vrijeme:1000}];
    d.experiments={A:{kind:'koraci',source:d.source,inputs}};
    d.source=d.source.replace('u.x <= 250','u.x <= 275');
    d.experiments.B={kind:'koraci',source:d.source,inputs};
    assert.equal(await scoreDraft(d),10);
  }
});

test('both temperature graph lessons can earn all points by following their A and B experiments',async()=>{
  const {sequenceInputs,scenarios,temperatureLimits}=await import('../src/grade4/scenarios');
  for(const path of ['iot2','us2'] as const){
    for(const id of ['Z2.1','Z2.3']){
      const d=fresh(path,id);
      const inputs=sequenceInputs(id==='Z2.1'?scenarios.Z2:temperatureLimits);
      d.experiments={A:{kind:'koraci',source:d.source,inputs}};
      const second=id==='Z2.1'?[...inputs,{vrijeme:11000,temperatura:34}]:inputs;
      if(id==='Z2.3')d.source=d.source.replace('<= 85','<= 60');
      d.experiments.B={kind:'koraci',source:d.source,inputs:second};
      assert.equal(await scoreDraft(d),10,path+'/'+id);
    }
  }
});

test('Z3.1 and Z3.2 replay the saved commands and programs independently of displayed relay states',async()=>{
  const {sequenceInputs,scenarios,voiceSynonyms}=await import('../src/grade4/scenarios');
  const {savedVoiceRows}=await import('../src/grade4/voiceLesson');
  for(const path of ['iot2','us2'] as const){
    for(const id of ['Z3.1','Z3.2']){
      const d=fresh(path,id);
      const inputs=sequenceInputs(id==='Z3.1'?scenarios.Z3:voiceSynonyms);
      d.experiments={A:{kind:'koraci',source:d.source,inputs}};
      d.voiceA=inputs.map(input=>({input,output:{relej:true}}));
      d.experiments.B={kind:'koraci',source:d.source,inputs};
      d.voiceB=inputs.map(input=>({input,output:{relej:false}}));
      const restored=schoolDraft(documentOf(d,'voice-record'));
      assert.deepEqual(savedVoiceRows(restored,'A'),d.voiceA);
      assert.deepEqual(savedVoiceRows(restored,'B'),d.voiceB);
      assert((await scoreDraft(d))<10);
      if(id==='Z3.1'){
        d.experiments.B.inputs=['otvori prozor','UKLJUČI SVJETLO.','otvori prozor'].map((govor,i)=>({govor,vrijeme:1000*(i+1)}));
        assert.deepEqual(savedVoiceRows(d,'B'),[]);
      } else {
        d.source=d.source.replace('naredba === "uključi svjetlo"', 'naredba === "uključi svjetlo" || naredba === "upali svjetlo"');
        d.experiments.B.source=d.source;
      }
      assert.equal(await scoreDraft(d),10);
      delete d.voiceA;
      assert.deepEqual(savedVoiceRows(schoolDraft(documentOf(d,'older-record')),'A'),[]);
    }
  }
});

test('Z4 compares the same packet with just distance or gateway changed, on both paths',async()=>{
  const {networkScenario,networkReplay,savedNetworkRows}=await import('../src/grade4/networkLesson');
  const {sequenceInputs}=await import('../src/grade4/scenarios');
  for(const path of ['iot2','us2'] as const){
    for(const id of ['Z4.1','Z4.2']){
      const d=fresh(path,id),s=networkScenario(id),a=sequenceInputs(s);
      assert.equal(d.source,s.source);
      assert.equal(a.length,id==='Z4.1'?3:6);
      const b=networkReplay(id,a,{metri:120,pristupnik:false});
      for(let i=0;i<a.length;i++)assert.deepEqual(b[i],id==='Z4.1'?{...a[i],metri:120}:{...a[i],pristupnik:false});
      d.experiments={A:{kind:'koraci',source:d.source,inputs:a},B:{kind:'koraci',source:d.source,inputs:a}};
      assert((await scoreDraft(d))<10);
      d.experiments.B={kind:'koraci',source:d.source,inputs:b};
      assert.equal(await scoreDraft(d),10);
      assert.deepEqual(savedNetworkRows(schoolDraft(documentOf(d,'older')), 'A'),[]);
    }
  }
  for(const metri of [-1,null,NaN])assert.throws(()=>networkReplay('Z4.1',[],{metri}),/udaljenost/);
});

test('BLE boundary and simultaneous delivery failures are visible in the network report',async()=>{
  const {networkScenario,networkRow}=await import('../src/grade4/networkLesson');
  const {runInNewContext}=await import('node:vm');
  const nearby={veza:'BLE',metri:15,pristupnik:true,mreza:true,vrijeme:1000};
  const inputs=[nearby,{...nearby,metri:16},{...nearby,pristupnik:false},{...nearby,mreza:false},
    {...nearby,metri:16,pristupnik:false,mreza:false}];
  const program=networkScenario('Z4.2').source;
  const outputs=runInNewContext(program+'; inputs.map(input => korak(input, {}))',{inputs},{timeout:1000});
  const rows=inputs.map((input,i)=>networkRow({input,output:outputs[i]}));
  assert.deepEqual(rows.map(row=>row[5]),['uvjeti zadovoljeni','izvan dosega','nema BLE pristupnika',
    'mreža nedostupna','izvan dosega, nema BLE pristupnika, mreža nedostupna']);
  assert(rows.every(row=>row[3]==='T1 · 24 °C' && row[6]==='2'));
});

test('all six shared touch and soil lessons preserve both experiments and score the observed change on each path',async()=>{
  const {fieldScenario,replayField,recordedField,soilRow}=await import('../src/grade4/fieldLessons');
  const {sequenceInputs}=await import('../src/grade4/scenarios');
  const {runInNewContext}=await import('node:vm');
  for(const path of ['iot2','us2'] as const)for(const id of ['Z1.1','Z1.2','Z6.1','Z6.2','Z6.3','Z6.4'] as const){
    const d=fresh(path,id),a=sequenceInputs(fieldScenario(id));
    const execute=(inputs:typeof a)=>runInNewContext(d.source+'; const state={}; inputs.map(input=>({input,output:korak(input,state)}))',{inputs},{timeout:1000});
    d.prediction='Predviđanje';d.fieldA=execute(a);
    d.experiments={A:{kind:'koraci',source:d.source,inputs:a}};
    const settings={...d.inputs,prag:35};
    let b=replayField(id,a,settings);
    if(id==='Z1.1')b=[...a,{x:160,y:115,vrijeme:4000}];
    if(id==='Z1.2'){d.source=d.source.replace('u.x <= 250','u.x <= 275');d.sketchRight=275;}
    if(id==='Z6.1')b=[...a,{...a[0],adc:1500,vrijeme:4000}];
    d.fieldB=execute(b);
    d.experiments.B={kind:'koraci',source:d.source,inputs:b};
    const restored=schoolDraft(documentOf(d,'shared'));
    assert.equal(recordedField(restored,'A').length,a.length);
    assert.equal(recordedField(restored,'B').length,b.length);
    if(id==='Z6.2')assert.equal(restored.fieldB?.find(f=>f.output.lokalniAlarm)?.input.vrijeme,2000);
    if(id==='Z6.4')assert.match(soilRow(restored.fieldB!.at(-1)!)[5],/T-5000 · 5000 ms · 30 %/);
    if(id==='Z1.2')assert.equal(restored.sketchRight,275);
    assert.equal(await scoreDraft(restored),10,path+'/'+id);
  }
});

test('IoT ORM lessons replay real A/B operations, including repeated reads and migration of a populated database',async()=>{
  for(const [unit,a,b] of [
    ['I1.2',0,1],['I3.2',0,1],['I3.3',1,2],['I3.4',1,1],['I4.2',0,0]
  ] as const){
    const d=fresh('iot2',unit), setups=iotPracticum[unit].setups;
    const record=(index:number,slot:'A'|'B')=>{
      if(unit==='I4.2')d.model=locationModel;
      d.orm=setups[index].orm!;
      const e=capture(d);
      if(e.kind!=='web')throw Error('Missing web example');
      e.observation={action:unit==='I4.2' && slot==='A'?'inspect':'orm',detail:'Testna tvrdnja, poslužitelj izvodi vlastiti pokus.'};
      d.experiments={...d.experiments,[slot]:e};
    };
    record(a,'A');record(b,'B');
    assert.equal(await scoreDraft(d),10,unit);
    d.orm='return [];';
    const forged=capture(d);
    if(forged.kind!=='web')throw Error('Missing web example');
    forged.observation={action:'orm',detail:'Svi retci su ispravni.'};d.experiments!.B=forged;
    assert.ok((await scoreDraft(d))<10,unit+' must verify real results');
  }
});

test('US 2 grades both executed runs for each embedded-systems practicum',async()=>{
  const {usLessons,usScenario}=await import('../src/grade4/usPracticum');
  const {sequenceInputs,scenarios}=await import('../src/grade4/scenarios');
  const failures:string[]=[];
  for(const [id,lesson] of Object.entries(usLessons)){
    const d=fresh('us2',id),a=sequenceInputs(usScenario(id));
    d.experiments={A:{kind:'koraci',source:d.source,inputs:a}};
    if(id.startsWith('U6.'))d.source=scenarios.U5.source;
    d.experiments.B={kind:'koraci',source:d.source,inputs:lesson.repeat(a)};
    const points=await scoreDraft(d);
    if(points!==10)failures.push(id+' '+points+'/10');
  }
  assert.deepEqual(failures,[]);
});

test('Z1.3 replays both subject-specific touch traces and ignores copied conclusions and stale wiring',async()=>{
  const {wiring,touchInputs,runTouchBus,busRow}=await import('../src/grade4/touchBus');
  for(const path of ['iot2','us2'] as const){
    const d=fresh(path,'Z1.3'),inputs=touchInputs(path);
    assert.equal(await scoreDraft(d),0);
    d.inputs.prediction='izostaje';
    d.frames=runTouchBus(d.source,inputs);d.experiments={A:capture(d)};
    assert.equal(await scoreDraft(d),2);
    d.source=wiring(6);d.frames=runTouchBus(d.source,inputs);d.experiments.B=capture(d);
    d.inputs.firstMs='2000';d.inputs.pair=busRow(d.frames[1])[4];
    assert.equal(await scoreDraft(schoolDraft(documentOf(d,'test'))),10);
    assert(d.experiments.B.kind==="koraci");
    d.experiments.B.inputs[1]={...inputs[1],x:0};
    assert.equal(await scoreDraft(d),2);
  }
});

test('Z1.4 replays subject-specific calibration and grades partial, copied and stale evidence', async () => {
  const {calibrationInputs, initialMapping, mappingSource, runCalibration} = await import('../src/grade4/touchCalibration');
  const {withinCalibrationTolerance} = await import('../school/grader/touch-calibration');
  assert(withinCalibrationTolerance(-2, 2));
  assert(!withinCalibrationTolerance(3, 0));
  assert(!withinCalibrationTolerance(0, -3));

  for (const path of ['iot2', 'us2'] as const) {
    const d = fresh(path, 'Z1.4');
    const inputs = calibrationInputs(path);
    const score = () => scoreDraft(d);
    assert.equal(d.source, initialMapping);
    assert.equal(await score(), 0);

    d.frames = runCalibration(path, d.source, inputs);
    d.experiments = {A: capture(d)};
    assert.equal(await score(), 1);
    // Reasonable but incorrect predictions are still recorded as hypotheses.
    d.inputs.prediction1 = '1, 1';
    d.inputs.prediction2 = '240, 2';
    assert.equal(await score(), 1);
    d.inputs.prediction2 = '2, 2';
    d.inputs.maxA = path === 'iot2' ? '209' : '275';
    d.inputs.maxB = '0';
    d.inputs.maxPoint = path === 'iot2' ? 'K2' : 'K1';
    d.fieldB = d.frames.map(f => ({input: f.input, output: {...f.output, dx: 0, dy: 0}}));
    d.experiments.B = capture(d); // identical snapshot, with a forged displayed trace
    assert.equal(await score(), 2);

    d.source = mappingSource({swap: false, flipX: path === 'us2', flipY: path === 'iot2'});
    d.frames = runCalibration(path, d.source, inputs);
    d.experiments.B = capture(d);
    // Both runs, predictions and the initial evidence row are valid, but the wrong axis was inverted.
    assert.equal(await score(), 4);

    d.source = mappingSource({swap: false, flipX: path === 'iot2', flipY: path === 'us2'});
    d.frames = runCalibration(path, d.source, inputs);
    d.fieldB = d.frames;
    d.experiments.B = capture(d);
    assert.equal(await scoreDraft(schoolDraft(documentOf(d, 'calibration-test'))), 10);
    d.inputs.maxB = '';
    assert.equal(await score(), 9);
    d.inputs.maxB = '0';
    d.inputs.maxPoint = path === 'iot2' ? 'K1' : 'K2';
    assert.equal(await score(), 9);
    d.inputs.maxPoint = path === 'iot2' ? 'K2' : 'K1';

    const corrected = d.source;
    d.source = initialMapping;
    assert.equal(await score(), 2);
    d.source = corrected;
    assert(d.experiments.B.kind === 'koraci');
    const snapshot = d.experiments.B;
    d.experiments.B = {...snapshot, inputs: inputs.slice(0, 3)};
    assert.equal(await score(), 2);
    d.experiments.B = {...snapshot, inputs: calibrationInputs(path === 'iot2' ? 'us2' : 'iot2')};
    assert.equal(await score(), 2);
    d.experiments.B = {...snapshot, inputs: inputs.map((input, i) => i === 4 ? {...input, x: 190} : input)};
    assert.equal(await score(), 2);
    d.experiments.B = snapshot;
    delete d.experiments.A;
    assert.equal(await score(), 0);
  }
});
