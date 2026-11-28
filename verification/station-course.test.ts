import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { gradeJob } from '../school/grader/official';
import { jobFor } from './school-contract-fixture';
import { collectionProfile, assessCollection } from '../src/grading/collections';
import { runTrial } from '../src/grading/runTrial';
import { stationConditions } from '../src/network/stationCourse';
import { readStationRecipe, StationLab, type StationId } from '../src/network/stationLab';
import { trialFile, responseFile } from '../src/grading/snapshot';
import { stationStarter, stationProgram, stationRecipe, prepareStationWork } from './station-fixture';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
import type { Project } from '../src/project/model';
const root = process.cwd();
function execute(project: Project, recipe: ReturnType<typeof stationRecipe>) {
  const proc = spawnSync(process.execPath, ['--import', 'tsx', 'verification/station-fixture.ts'], {
    input: JSON.stringify({ project, recipe }),
    encoding: 'utf8',
    timeout: 65000,
    maxBuffer: 5 * 1024 * 1024,
  });
  assert.equal(proc.status, 0, proc.stderr?.slice(-500));
  return JSON.parse(proc.stdout);
}
for (const track of ['iot', 'us'])
  for (const target of ['micropython', 's3-cpp'])
    for (const id of ['V4.4', 'V4.5', 'V4.6'] as StationId[]) {
      test(
        'Postaja ' + track + '/' + id + ' ' + target + ' · službena provjera svakog kriterija',
        async () => {
          const p = stationStarter(track, id, target),
            key = track + '/' + id,
            profile = collectionProfile(key);
          assert.equal(profile.checkerVersion, '26H.1');
          assert.equal(collectionProfile(key, 1).checkerVersion, '26C.1');
          prepareStationWork(p, id);
          const r = await gradeJob(jobFor(p, profile), { root });
          assert.equal(r.points, 10, JSON.stringify(r));
          assert(r.criteria.every((c: { passed: boolean }) => c.passed));
        },
      );
    }
test('Prazni i djelomični rad daju iste pojedinačne bodove lokalno i u školi', async () => {
  const key = 'iot/V4.4',
    p = stationStarter('iot', 'V4.4', 'micropython'),
    profile = collectionProfile(key);
  const compare = async (want: number) => {
    const local = await assessCollection(key, p, (t) =>
      runTrial(t, undefined, 42, {
        load: loadMicroPython,
        machine: readFileSync('public/machine.py', 'utf8'),
      }),
    );
    const school = await gradeJob(jobFor(p, profile), { root });
    assert.equal(school.points, want, JSON.stringify(school));
    assert.deepEqual(
      local.criteria.map((c) => c.points),
      school.criteria.map((c: { points: number }) => c.points),
    );
  };
  await compare(0);
  prepareStationWork(p, 'V4.4');
  const cap = JSON.parse(p.files[trialFile(0)]);
  cap.station.actions = cap.station.actions.slice(0, 4);
  p.files[trialFile(0)] = JSON.stringify(cap);
  await compare(3);
  delete p.files[responseFile];
  delete cap.station.actions;
  p.files[trialFile(0)] = JSON.stringify(cap);
  await compare(0);
});
test('Pogrešan uređaj, prekinuti sklop i nedovršeni učenički program ne daju potpun rezultat', () => {
  const p = stationStarter('iot', 'V4.4', 'micropython'),
    r = stationRecipe(p);
  const bad = execute(p, r),
    f = stationConditions(bad, 0);
  assert(f[0] && !f[1] && !f[2] && !f[3] && !f[6]);
  const wired = stationProgram(p),
    sensor = wired.circuit.components.find((c) => c.kind === 'ds18b20')!.id;
  wired.circuit.wires = wired.circuit.wires.filter(
    (w) =>
      !(w.from.component === sensor && w.from.pin === 'DQ') &&
      !(w.to.component === sensor && w.to.pin === 'DQ'),
  );
  assert(!stationConditions(execute(wired, { ...r, actions: r.actions.slice(0, 4) }), 0)[0]);
  const a = new StationLab('mp-tcp-4', r.boot, 'V4.4'),
    b = new StationLab('mp-tcp-4', '4444000011112222', 'V4.4');
  const wire = {
    type: 'telemetry',
    device_id: 'u07',
    boot_id: r.boot,
    sequence: 1,
    attempt_time_ms: 740,
    temperature_c: 29,
    mode: 'AUTO',
    target: 'OPEN',
    alarm_state: 'OFF',
  };
  assert.equal(b.stationPort.writeLine(JSON.stringify(wire) + '\n'), 0);
  assert.equal(b.view.page, undefined);
  assert.equal(a.stationPort.writeLine(JSON.stringify({ ...wire, device_id: 'u99' }) + '\n'), 0);
  assert.equal(a.stationPort.writeLine(JSON.stringify(wire)), 0);
  assert.equal(a.stationPort.writeLine(JSON.stringify(wire) + '\n'), 1);
  assert(!readStationRecipe({ ...r, actions: [{ kind: 'stop' }, { kind: 'next' }] }, p));
});
test('Samo promjena praga, različita pokretanja i neovisni dokazi za A/B/C', async () => {
  const p = stationStarter('us', 'V4.6', 'micropython'),
    key = 'us/V4.6';
  prepareStationWork(p, 'V4.6');
  const mockRun = async (t: any) => ({
    passed: true,
    conditions: Array(t.index === 0 ? 4 : 2).fill(true),
    explanation: '',
  });
  const before = p.files[trialFile(1)],
    b = JSON.parse(before);
  b.files['main.py'] += '\nprint("drukčiji program")';
  p.files[trialFile(1)] = JSON.stringify(b);
  assert.equal((await assessCollection(key, p, mockRun)).points, 8);
  const c = JSON.parse(p.files[trialFile(2)]);
  c.station.boot = JSON.parse(p.files[trialFile(0)]).station.boot;
  p.files[trialFile(1)] = before;
  p.files[trialFile(2)] = JSON.stringify(c);
  assert.equal((await assessCollection(key, p, mockRun)).points, 8);
});
