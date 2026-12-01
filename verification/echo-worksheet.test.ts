import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { echoCriteria } from '../public/i2c-worksheet.mjs';
import { jobFor } from './school-contract-fixture';
import type { Project } from '../src/project/model';

test('OP-16 awards the actual two exchanges and retained echo across a scripted outage', async () => {
  const profile = registry.profiles.find(p => p.taskKey === 'izborni/OP-16')!;
  assert.deepEqual(echoCriteria, profile.criteria);
  const starter: Project = JSON.parse(readFileSync('.build/school-catalog/OP-16-micropython.json','utf8'));
  const program = readFileSync('verification/fixtures/echo-worksheet.py','utf8');
  for (const [source, expected] of [
    [program, 10], [starter.files[starter.entryFile], 1],
    [program.replace('print(bus.scan())','pass'), 9],
    [program.replace('0x55','0x56').split('try:')[0], 4],
    [program.replace('    bus.readfrom(address, 3)','    pass'), 7],
    [program.replace('print(bus.scan())\nprint(bus.scan())','print(bus.scan())'), 7],
    [program.replace('print(bus.readfrom(address, 3))','bus.writeto(address, bytes([0x33,0x44,0x55]))\nprint(bus.readfrom(address, 3))'), 7],
    ['print("0x38 10 20 33 44 55")', 0],
  ] as const) {
    const p = structuredClone(starter);
    p.files[p.entryFile] = source;
    p.files['radni-list-biljeske.txt'] = 'Trag 10/10';
    const result = await gradeJob(jobFor(p, profile), {root:process.cwd()});
    assert.equal(result.status, 'evaluated', JSON.stringify(result));
    assert.equal(result.points, expected, JSON.stringify(result));
  }
  const bad = structuredClone(starter);
  bad.files[bad.entryFile] = program.replace('except OSError:', 'except ValueError:');
  const error = await gradeJob(jobFor(bad, profile), {root:process.cwd()});
  assert.equal(error.status,'program_error');
  assert.equal(error.points,0);
});
