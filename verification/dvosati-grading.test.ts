import test from 'node:test';
import assert from 'node:assert/strict';
import { light, starter } from './dvosati-fixture';
import { httpRecipe } from './http-fixture';
import { jobFor } from './school-contract-fixture';
import { documentOf } from '../src/grade4/school';
import { fresh } from '../src/grade4/drafts';
import { contractDigest, publishedRubric } from '../school/grader/contract';
import { digest, gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { trialFile, trialSnapshot } from '../src/grading/snapshot';
import { libraryMain, libraryFile } from '../src/lessons/studentLibrary';
import type { Project } from '../src/project/model';

function referenceLibrary(p: Project) {
  const file = libraryFile(p);
  p.files[file] = p.files[file]
    .replace('DOVRSENO = False', 'DOVRSENO = True')
    .replace(
      'raise NotImplementedError("S1")',
      'return (True, raw+offset) if _number(raw) and _number(offset) and -55<=raw<=125 and -55<=raw+offset<=125 else (False,None)',
    )
    .replace(
      'raise NotImplementedError("S2")',
      `if type(target_open) is not bool: return None
    lo, hi, a, b = [config[k] for k in ('servo_min_us','servo_max_us','closed_us','open_us')]
    if not (500<=lo<hi<=2500 and lo<=a<=hi and lo<=b<=hi and a!=b): return None
    return b if target_open else a`,
    )
    .replace(
      'raise NotImplementedError("S3")',
      `if not self._ready: return 'NOT_READY'
        if type(target_open) is not bool or select_pulse(target_open,self._config) is None: return 'BAD_TARGET'
        self._io.apply_target(target_open)
        self._target_open=target_open
        return 'ACCEPTED'`,
    );
}
function capture(p: Project) {
  for (const [i, mode] of (['A', 'B'] as const).entries()) {
    p.files[p.entryFile] = libraryMain(true, mode);
    p.files[trialFile(i)] = trialSnapshot(p);
  }
}
test('School verifier executes the pupil test and detects an induced defect', async () => {
  const p = starter('us', 'C4-04');
  referenceLibrary(p);
  capture(p);
  p.files['dvosat-rad.json'] = JSON.stringify({ answer: '2' });
  p.files['dvosat-test.txt'] = `from vent_model_ucenik import corrected_temperature
tests=[(20,(True,20)),(-55,(True,-55)),(125,(True,125)),(126,(False,None))]
results=[corrected_temperature(x,0)==expected for x,expected in tests]
print('PROVJERA OK' if all(results) else 'PROVJERA GRESKA')`;
  const profile = registry.profiles.find((r) => r.taskKey === 'us/C4-04')!;
  const result = await gradeJob(jobFor(p, profile), { root: process.cwd() });
  assert.equal(result.points, 10, JSON.stringify(result));
  p.files['dvosat-test.txt'] = "print('PROVJERA OK')";
  const forged = await gradeJob(jobFor(p, profile), { root: process.cwd() });
  assert.equal(forged.points, 4, JSON.stringify(forged));
});
test('Both clients run on the initial and changed library and independently confirm changed open and retained closed outputs', async () => {
  const p = starter('iot', 'C4-07');
  referenceLibrary(p);
  capture(p);
  p.files['dvosat-prije-a.json'] = p.files[trialFile(0)];
  p.files['dvosat-prije-b.json'] = p.files[trialFile(1)];
  const f = libraryFile(p);
  p.files[f] = p.files[f].replace('return b if target_open else a', 'return b+20 if target_open else a');
  capture(p);
  p.files['dvosat-rad.json'] = JSON.stringify({ answer: '1720' });
  const profile = registry.profiles.find((r) => r.taskKey === 'iot/C4-07')!;
  const result = await gradeJob(jobFor(p, profile), { root: process.cwd() });
  assert.equal(result.points, 10, JSON.stringify(result));
});
test('Native HTTP pilots replay three independent sample IDs and device acknowledgements in both languages', async () => {
  for (const id of ['IO1-11', 'IO1-12'] as const)
    for (const target of ['micropython', 's3-cpp']) {
      const p = starter('iot', id, target),
        capture = JSON.parse(trialSnapshot(p));
      capture.network = httpRecipe(p);
      p.files[trialFile(0)] = JSON.stringify(capture);
      p.files['dvosat-rad.json'] = JSON.stringify({ answer: id === 'IO1-11' ? '0,2' : '12' });
      const profile = registry.profiles.find((r) => r.taskKey === 'iot/' + id)!;
      const result = await gradeJob(jobFor(p, profile), { root: process.cwd() });
      assert.equal(result.points, 10, JSON.stringify(result));
    }
});
test('Official grader reconstructs a station trace from operations and ignores forged measured output', async () => {
  const d = fresh('us2', 'U9.2'),
    profile = registry.profiles.find((r) => r.taskKey === 'us2/U9.2')!;
  d.station = { ops: [light(0, 200), light(5, 200)], answer: '195 205' };
  const rubric = publishedRubric(profile);
  async function grade() {
    const doc = documentOf(d, 'grade4-pilot');
    doc.work.checks = [{ pass: true, points: 10 }];
    const projectJson = JSON.stringify(doc);
    return gradeJob(
      {
        format: 'labosv2-grading-job',
        version: 2,
        jobId: 7,
        attemptId: 3,
        revision: 2,
        taskKey: profile.taskKey,
        checkerVersion: profile.checkerVersion,
        profileId: profile.id,
        target: 'postaja4',
        rubric,
        rubricDigest: contractDigest(rubric),
        contractHash: contractDigest(profile.contract),
        seed: '5'.repeat(64),
        projectJson,
        snapshotHash: digest(projectJson),
        rubricHash: '2'.repeat(64),
      },
      { root: process.cwd() },
    );
  }
  assert.equal((await grade()).points, 10);
  d.station.ops = [];
  assert.equal((await grade()).points, 0);
});

test('C4-05 requires the second client to react to the submitted library and preserves its former report',async()=>{
  const p=starter('us','C4-05'),profile=registry.profiles.find(r=>r.taskKey==='us/C4-05')!;
  referenceLibrary(p);capture(p);p.files['dvosat-rad.json']=JSON.stringify({answer:'OPEN'});
  const old=structuredClone(p);
  assert.equal((await gradeJob(jobFor(old,profile),{root:process.cwd()})).points,10);
  const revised=registry.profiles.find(r=>r.id==='29B-us-C4-05@2')!;
  assert.equal((await gradeJob(jobFor(old,revised),{root:process.cwd()})).points,10);
  const decoupled=structuredClone(old);
  decoupled.files['postaja_sim.py']=decoupled.files['postaja_sim.py'].replace('impuls = select_pulse(otvoren, self.config)','impuls = 1700 if otvoren else 1200');
  capture(decoupled);
  assert.equal((await gradeJob(jobFor(decoupled,profile),{root:process.cwd()})).points,10);
  assert.equal((await gradeJob(jobFor(decoupled,revised),{root:process.cwd()})).points,7);
  const f=libraryFile(p);
  p.files[f]=p.files[f].replace('return b if target_open else a','return a');capture(p);
  const changed=await gradeJob(jobFor(p,profile),{root:process.cwd()});
  assert.equal(changed.criteria.find((r:any)=>r.id==='AB').points,0);
  assert.equal((await gradeJob(jobFor(old,profile),{root:process.cwd()})).points,10);
});
