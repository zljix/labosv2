import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, importDraft, jsonDraft } from '../src/grade4/drafts';
import { documentOf } from '../src/grade4/school';
import { sequenceInputs } from '../src/grade4/scenarios';
import { temperatureSamples } from '../src/grade4/temperatureSamples';
import { gradingSupport } from '../school/grader/coverage';
import { publishedRubric, contractDigest } from '../school/grader/contract';
import { gradeJob, digest } from '../school/grader/official';
import registry from '../school/grader/profiles.json';

for (const path of ['iot2','us2'] as const) {
  test(path + ' · Z2.2 distinguishes a missing sample from zero and preserves the published Z2.3 check', async () => {
    const d = fresh(path,'Z2.2');
    const profileId = gradingSupport(path+'/Z2.2','postaja4').profileId;
    const profile = registry.profiles.find(p => p.id === profileId)!;
    const rubric = publishedRubric(profile);
    async function score() {
      const projectJson = JSON.stringify(documentOf(d,'temperature-sample-test'));
      const result = await gradeJob({format:'labosv2-grading-job',version:2,jobId:1,attemptId:1,revision:1,
        profileId,checkerVersion:profile.checkerVersion,target:'postaja4',taskKey:profile.taskKey,seed:'a7'.repeat(32),
        projectJson,snapshotHash:digest(projectJson),rubric,rubricHash:'1'.repeat(64),rubricDigest:contractDigest(rubric),
        contractHash:contractDigest(profile.contract)},{root:process.cwd()});
      assert.equal(result.status,'evaluated',JSON.stringify(result));
      return result.points;
    }
    assert.equal(profile.checkerVersion,'30A.1');
    assert.match(gradingSupport(path+'/Z2.3','postaja4').criteria[1].description,/60 °C/);
    const inputs = sequenceInputs(temperatureSamples);
    d.inputs.temperatura = null;
    assert.equal(importDraft(jsonDraft(d),path,d.unit).inputs.temperatura,null);
    assert.equal(await score(),0);
    d.experiments = {A:{kind:'koraci',source:d.source,inputs}};
    assert.equal(await score(),6);
    d.experiments.B = {kind:'koraci',source:d.source,inputs};
    assert.equal(await score(),6);
    d.experiments.B.inputs = inputs.map(u => ({...u,temperatura:u.temperatura ?? 0}));
    assert.equal(await score(),10);
    // Falsified local traces never replace replay of the saved source.
    d.frames = [{input:{temperatura:null},output:{temperatura:null,valjano:false,razlog:'nema očitanja'}}];
    d.source = d.source.replace('Number.isFinite(t) &&','');
    d.experiments.B.source = d.source;
    assert.equal(await score(),6); // B gives 0 °C correctly, but the submitted program accepts null.
    d.source = temperatureSamples.source.replace('t <= 85','t <= 60');
    d.experiments.B.source = d.source;
    assert.equal(await score(),4);
  });
}

test('uvoz starije predaje čuva B samo kad se radni trag podudara sa spremljenim pokusom', () => {
  const d = fresh('iot2','Z2.2');
  delete d.temperatureB;
  const inputs = sequenceInputs(temperatureSamples).map(u => ({...u,temperatura:u.temperatura ?? 0}));
  d.frames = inputs.map(input => ({input, output:{temperatura:input.temperatura,valjano:true}}));
  d.experiments = {B:{kind:'koraci',source:d.source,inputs}};
  const restored = importDraft(jsonDraft(d),d.path,d.unit);
  assert.deepEqual(restored.temperatureB,d.frames);
  d.frames = d.frames.slice(0,1);
  assert.deepEqual(importDraft(jsonDraft(d),d.path,d.unit).temperatureB,[]);
  restored.frames = [];
  assert.deepEqual(importDraft(jsonDraft(restored),d.path,d.unit).temperatureB,restored.temperatureB);
});

test('legacy graph records keep the unlabelled trace separate from A and B',async()=>{
  const {recordedTemperature}=await import('../src/grade4/temperatureSamples');
  const {report}=await import('../src/grade4/report');
  const {pathUnit}=await import('../src/grade4/catalog');
  const {unzipSync,strFromU8}=await import('fflate');
  const d=fresh('us2','Z2.3');
  const input={temperatura:82,vrijeme:1000};
  d.baseline=d.frames=[{input,output:{valjano:true,temperatura:82,maksimum:82,vrijemeMaksimuma:1000}}];
  d.experiments={A:{kind:'koraci',source:d.source,inputs:[input]}};
  const old=importDraft(jsonDraft(d),d.path,d.unit);
  assert.deepEqual(recordedTemperature(old,'A'),[]);
  const xml=strFromU8(unzipSync(report(old,pathUnit(d.path,d.unit)!))['word/document.xml']);
  for(const label of ['Ranije sačuvan trag za usporedbu','Radni trag','Stariji zapis'])assert(xml.includes(label));
});
