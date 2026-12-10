import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assertSchoolLiveness} from '../scripts/school-host-checks.mjs';
import {latencySummary} from './school-load-metrics.mjs';
import './pilot.test.mjs';

test('current PHP liveness capabilities match the profile; stale 23B expectations and readiness claims fail', () => {
  const profile = JSON.parse(readFileSync('school/profile.json'));
  const current = {application: 'labosv2', stage: profile.stage, status: 'alive', features: profile.features};
  assert.doesNotThrow(() => assertSchoolLiveness(current, profile));
  assert.throws(() => assertSchoolLiveness({...current, stage: '23B'}, profile));
  assert.throws(() => assertSchoolLiveness({...current, features: {...current.features, officialGrading: false}}, profile));
  assert.throws(() => assertSchoolLiveness({...current, ready: true}, profile));
});
test('nearest-rank latency percentiles preserve zero, do not mutate samples and distinguish missing evidence', () => {
  const values = [100, 0, ...Array.from({length: 18}, (_, i) => i + 1)], copy = [...values];
  assert.deepEqual(latencySummary(values), {samples: 20, p50Ms: 9, p95Ms: 18, maxMs: 100});
  assert.deepEqual(values, copy);
  assert.deepEqual(latencySummary([]), {samples: 0, p50Ms: null, p95Ms: null, maxMs: null});
  for (const invalid of [[NaN], [Infinity], [-1], ['2']]) assert.throws(() => latencySummary(invalid));
});
