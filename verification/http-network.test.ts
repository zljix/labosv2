import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import {
  HttpLab,
  address,
  httpProfile,
  newRecipe,
  wordExcerpt,
  readRecipe,
  type Action,
  type Recipe,
} from '../src/network/httpLab';
import { httpRecipe, httpBoot as boot } from './http-fixture';
import type { HttpView } from '../src/network/httpLab';

import { assessCollection, collectionProfile, projectCollectionVersion } from '../src/grading/collections';
import { trialSnapshot, responseFile } from '../src/grading/snapshot';
import { gradeJob } from '../school/grader/official';
import { jobFor } from './school-contract-fixture';
import type { Project } from '../src/project/model';
function starter(target: string): Project {
  return JSON.parse(readFileSync('.build/school-catalog/iot-V2_1-' + target + '.json', 'utf8'));
}
function run(p: Project, r: Recipe): { view: HttpView; conditions: boolean[] } {
  const child = spawnSync(process.execPath, ['--import', 'tsx', 'verification/http-fixture.ts'], {
    input: JSON.stringify({ project: p, recipe: r }),
    encoding: 'utf8',
    timeout: 25000,
  });
  assert.equal(child.status, 0, child.stderr);
  return JSON.parse(child.stdout);
}
function save(p: Project, r: Recipe) {
  p.files['pokus-prije.json'] = JSON.stringify({ ...JSON.parse(trialSnapshot(p)), network: r });
}
for (const target of ['micropython', 's3-cpp']) {
  test('V2.1 ' + target + ' reproduces both station traffic and the board outputs', async () => {
    const p = starter(target),
      r = httpRecipe(p);
    const lab = run(p, r);
    assert.deepEqual(lab.conditions, Array(8).fill(true));
    assert.equal(lab.view.marks.length, 3);
    assert.equal(lab.view.latest?.open, false);
    for (const t of lab.view.tickets) {
      assert(t.issued < t.delivered!);
      assert(t.delivered! < t.ack!);
    }
    const ref = spawnSync('python3', ['verification/http-reference.py'], {
      input: JSON.stringify({ profile: r.profile, records: lab.view.traffic }),
      encoding: 'utf8',
    });
    assert.equal(ref.status, 0, ref.stderr);
    assert(!wordExcerpt(lab.view).includes('session'));
    // Repeated refresh, duplicate selections and marks from another boot cannot earn new points.
    const partial = newRecipe(r.profile, boot);
    partial.actions = [
      { kind: 'open', value: address },
      { kind: 'next' },
      { kind: 'mark', boot, seq: 1 },
      { kind: 'refresh' },
      { kind: 'mark', boot, seq: 1 },
      { kind: 'mark', boot: 'eeeeeeeeeeeeeeee', seq: 1 },
      { kind: 'command', command: 'OPEN', authorized: true },
      { kind: 'stop' },
      { kind: 'wait' },
    ];
    const stopped = run(p, partial);
    assert.equal(stopped.view.displayed?.seq, 1);
    assert.equal(stopped.view.displayed?.open, false);
    assert.equal(stopped.view.tickets[0].ack, undefined);
    assert.deepEqual(stopped.conditions, [true, false, false, false, false, false, false, false]);
    const local = (p: Project) =>
      assessCollection(
        'iot/V2.1',
        p,
        async (t) => {
          const result = run(
            { ...t.project, files: { ...t.project.files, 's3-build.json': p.files['s3-build.json'] } },
            t.network!,
          );
          return { passed: result.conditions.every(Boolean), conditions: result.conditions, explanation: '' };
        },
        2,
      );
    const official = (p: Project) =>
      gradeJob(jobFor(p, collectionProfile('iot/V2.1')), { root: process.cwd() });
    for (const [capture, score] of [
      [undefined, 0],
      [partial, 1],
      [r, 10],
    ] as const) {
      if (capture) save(p, capture);
      if (score === 10) p.files[responseFile] = '3';
      const a = await local(p),
        b = await official(p);
      assert.equal(a.points, score);
      assert.equal(b.points, score, JSON.stringify(b));
      assert.deepEqual(a.criteria, b.criteria);
    }
    assert.equal(projectCollectionVersion('iot/V2.1', p, '26C-iot-V2.1@1'), 1);
    assert.equal(collectionProfile('iot/V2.1', 1).criteria.length, 3);
  });
}
test('service, route, read-only key and selected device have independent effects', async () => {
  const p = starter('s3-cpp'),
    r = newRecipe('cpp-http-1', boot);
  const actions: Action[] = [
    { kind: 'open', value: address + 'nema' },
    { kind: 'open', value: 'http://postaja.lab:8081/' },
    { kind: 'open', value: address },
    { kind: 'next' },
    { kind: 'command', command: 'OPEN', authorized: false },
    { kind: 'view', value: 'u99' },
    { kind: 'next' },
    { kind: 'service', on: false },
    { kind: 'next' },
    { kind: 'service', on: true },
    { kind: 'refresh' },
  ];
  r.actions = actions;
  const lab = run(p, r);
  assert(lab.view.traffic.some((t) => t.status === 403));
  assert(lab.view.traffic.some((t) => t.status === 404));
  assert(lab.view.traffic.some((t) => t.status === null && t.sender === 'ESP32'));
  assert.equal(lab.view.displayed, undefined);
  assert.equal(lab.view.tickets.length, 0);
  assert.equal(lab.view.local?.seq, 3);
  assert.equal(lab.view.latest?.seq, 2);
  const second = new HttpLab(r.profile, boot);
  assert.equal(second.view.latest, undefined);
  assert.equal(readRecipe({ ...r, actions: [{ kind: 'stop' }, { kind: 'next' }] }, p), undefined);
});
test('omitting OPEN in student MicroPython costs its processing and output points', async () => {
  const p = starter('micropython');
  p.files['main.py'] = p.files['main.py'].replace('if prihvacena:', 'if prihvacena and radnja != "OPEN":');
  const lab = run(p, httpRecipe(p));
  assert.deepEqual(lab.conditions, [true, true, true, false, true, true, false, true]);
});

test(
  'changed Arduino OPEN handling is recompiled by the school and loses the same two points',
  { skip: !process.env.LAB_TEST_S3_ROOT },
  async () => {
    const p = starter('s3-cpp');
    p.files['main.ino'] = p.files['main.ino'].replace(
      'if (prihvacena) nacin',
      'if (prihvacena && poruka.radnja != OPEN) nacin',
    );
    save(p, httpRecipe(p));
    p.files[responseFile] = '3';
    const toolchain = process.env.LAB_TEST_S3_ROOT!;
    const report = await gradeJob(jobFor(p, collectionProfile('iot/V2.1')), {
      root: process.cwd(),
      compile: true,
      s3Toolchain: toolchain,
      clang: toolchain + '/bin/clang++-19',
      opt: toolchain + '/bin/wasm-opt',
    });
    assert.equal(report.points, 8, JSON.stringify(report));
    assert.deepEqual(
      report.criteria.filter((c: any) => !c.passed).map((c: any) => c.id),
      ['izmjena.1', 'izmjena.4'],
    );
  },
);
