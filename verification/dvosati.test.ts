import { httpRecipe } from './http-fixture';
import { documentOf } from '../src/grade4/school';
import { contractDigest, publishedRubric } from '../school/grader/contract';
import { digest } from '../school/grader/official';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { lessons, isStation } from '../src/dvosati/guide';
import {
  stationAssess,
  emptyStation,
  lightRun,
  readStation,
  type Op,
  type Send,
  type Light,
} from '../src/dvosati/station';
import { assignableUnits } from '../src/grade4/catalog';
import { fresh, importDraft, jsonDraft } from '../src/grade4/drafts';
import { report } from '../src/grade4/report';
import { gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { jobFor } from './school-contract-fixture';
import {
  readSheet,
  nativeProfile,
  nativeId,
  forTrack,
  parent,
  samples,
  pollTrace,
} from '../src/dvosati/native';
import { trialFile, trialSnapshot } from '../src/grading/snapshot';
import { libraryMain, libraryFile } from '../src/lessons/studentLibrary';
import { collectionProfile, projectCollectionVersion } from '../src/grading/collections';
import type { Project } from '../src/project/model';
const send = (time: number, rh = 55, node: 'P1' | 'P2' = 'P1'): Send => ({
  kind: 'send',
  node,
  time,
  rh,
  temp: 22,
});
const get = (id: string): Op => ({ kind: 'get', id });
function light(width: number, interval: number): Light {
  const o: Light = { kind: 'light', width, interval, predicted: 0 };
  return { ...o, predicted: lightRun(o).switches };
}
test('Six new stations replay their measurements, reject empty or malformed work, and export the same result', () => {
  const runs = [light(2, 100), light(8, 100), light(5, 100)];
  const best = runs
    .map(lightRun)
    .filter((r) => r.delay !== null && r.delay <= 400)
    .sort((a, b) => a.switches - b.switches || a.delay! - b.delay!)[0].o.width;
  const cases: Record<string, [Op[], string]> = {
    'Z5.1': [[send(100), send(200, 45), send(300, 101)], '2'],
    'Z5.2': [[send(100), send(200, 45), get('P1-2'), get('absent'), get('P1-1')], 'P1-1'],
    'Z5.4': [[send(100), send(300, 45, 'P2'), send(200), get('P2-2')], 'P1-1 P1-3 P2-2'],
    'U9.1': [[light(0, 100), light(0, 200)], '0'],
    'U9.2': [[light(0, 200), light(5, 200)], '195 205'],
    'U9.3': [runs, String(best)],
  };
  for (const [id, [ops, answer]] of Object.entries(cases)) {
    assert(isStation(id));
    const w = readStation({ ops, answer }, id);
    assert(
      stationAssess(id, w).every((r) => r.pass),
      id,
    );
    assert(
      stationAssess(id, emptyStation()).every((r) => !r.pass),
      id,
    );
    assert(!stationAssess(id, { ops, answer: 'neispravno' })[3].pass);
    assert.throws(() => readStation({ ops: Array(81).fill(ops[0]), answer }, id));
    const d = fresh('us2', id);
    d.station = w;
    const restored = importDraft(jsonDraft(d), 'us2', id);
    assert.deepEqual(restored.station, w);
    const unit = assignableUnits('us2').find((u) => u.id === id)!;
    const body = strFromU8(unzipSync(report(restored, unit))['word/document.xml']);
    assert(body.includes('Dnevnik izvedenih pokusa'));
    assert(body.includes(id.startsWith('Z') ? 'HTTP 201' : 'preklapanja') || body.includes('izmjereno'));
  }
  assert.throws(() => readStation({ ops: [light(2, 100)], answer: '' }, 'Z5.1'));
});
function starter(track: string, id: string, target = 'micropython'): Project {
  return JSON.parse(
    readFileSync('.build/school-catalog/' + track + '-' + id + '-' + target + '.json', 'utf8'),
  );
}
test('Every 90-minute pilot opens under the correct edition and frozen school rubric', () => {
  assert.equal(Object.keys(lessons).length + 1, 19);
  for (const track of ['iot', 'us'])
    for (const id of forTrack(track))
      for (const target of ['micropython', 's3-cpp']) {
        const p = starter(track, id, target),
          key = track + '/' + parent[id],
          base = collectionProfile(key);
        const profile = nativeProfile(track, id, base);
        assert.deepEqual(
          registry.profiles.find((r) => r.id === profile.id),
          profile,
        );
        assert.equal(nativeId(p), id);
        assert.equal(projectCollectionVersion(key, p, profile.id), base.contract.version);
        assert.equal(
          profile.criteria.reduce((s, c) => s + c.maxPoints, 0),
          10,
        );
      }
  const w = readSheet(starter('iot', 'IO1-13'));
  assert.deepEqual(samples(w, 2), [4]);
  assert.deepEqual(samples(w, 3), []);
  assert.deepEqual(
    pollTrace(3).map((r) => r.id),
    ['—', 'M2', 'M3'],
  );
});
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
