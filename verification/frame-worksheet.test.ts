import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { frameCriteria } from '../src/radni-listovi/frameCheck';
import { jobFor } from './school-contract-fixture';
import type { Project } from '../src/project/model';

const profile = registry.profiles.find(p => p.taskKey === 'izborni/OP-17')!;
const starter: Project = JSON.parse(readFileSync('.build/school-catalog/OP-17-micropython.json', 'utf8'));
const program = readFileSync('verification/fixtures/frame-worksheet.py', 'utf8');
async function execute(source: string) {
  const p = structuredClone(starter);
  p.files[p.entryFile] = source;
  p.files['radni-list-biljeske.txt'] = '10/10; obje slike točne';
  return gradeJob(jobFor(p, profile), { root: process.cwd() });
}

test('OP-17 grades emitted MicroPython pixels, clipping, incomplete pairs and program errors', async () => {
  assert.deepEqual(frameCriteria, profile.criteria);
  for (const [source, expected] of [
    [starter.files[starter.entryFile], 0], [program, 10],
    [program.replace('(120,125)', '(120,124)'), 6],
    [program.replace('(120,125)', '(120,)'), 4],
    [program.replace('    fb.fill(0)','    pass'), 6],
    [program.replace('fb.pixel(5,2,1)', 'pass'), 8],
    ['print("both drawings correct")', 0],
  ] as const) {
    const result = await execute(source);
    assert.equal(result.status, 'evaluated', JSON.stringify(result));
    assert.equal(result.points, expected, JSON.stringify(result));
  }
  const broken = await execute(program + '\nraise ValueError("oops")');
  assert.equal(broken.status, 'program_error');
  assert.equal(broken.points, 0);
});
