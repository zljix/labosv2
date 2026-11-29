import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import profiles from '../school/grader/profiles.json';
import { gradeJob, digest } from '../school/grader/official';
import { contractDigest, publishedRubric } from '../school/grader/contract';
import { course, diagnostics, type ExerciseId } from '../src/plc/course';
import { referenceProgram, referenceWires } from '../src/plc/exercises';
import { blankProject, type Project } from '../src/plc/project';
import { grade } from '../src/plc/check';
import { deliverSchoolProject, openSchoolPanel, queueSchoolProject, schoolRecord } from '../src/plc/school';
import type { SchoolApi } from '../src/platform/schoolSync';

const root = process.cwd();
function solution(id: ExerciseId, language: 'LAD' | 'FBD') {
  const p = blankProject(id, language),
    d = diagnostics[id];
  p.program = referenceProgram(id);
  p.wires = referenceWires(id);
  p.prediction = { output: d.expected[0], lamp: d.expected[1], terminal: d.terminal };
  return p;
}
function job(p: Project, target: string) {
  const profile = profiles.profiles.find((x) => x.taskKey === 'plc-r4/' + p.exercise)!,
    rubric = publishedRubric(profile);
  const projectJson = JSON.stringify(p);
  return {
    format: 'labosv2-grading-job',
    version: 2,
    profileId: profile.id,
    jobId: 11,
    attemptId: 12,
    revision: 3,
    target,
    taskKey: profile.taskKey,
    rubric,
    checkerVersion: profile.checkerVersion,
    rubricHash: '1'.repeat(64),
    rubricDigest: contractDigest(rubric),
    contractHash: contractDigest(profile.contract),
    seed: 'b'.repeat(64),
    projectJson,
    snapshotHash: digest(projectJson),
  };
}
test('the school worker executes all native LAD/FBD sources and matches the local ten criteria for the same revision', async () => {
  for (const { id } of course)
    for (const language of ['LAD', 'FBD'] as const) {
      const p = solution(id, language),
        local = grade(p);
      const report = await gradeJob(job(p, 'plc-' + language.toLowerCase()), { root });
      assert.equal(report.status, 'evaluated', JSON.stringify(report));
      assert.equal(report.points, 10);
      assert.equal(report.provenance.language, language);
      assert.deepEqual(
        report.criteria.map((c: any) => [c.description, c.passed]),
        local.points.map((c) => [c.label, c.passed]),
      );
    }
  const p = solution('PLC02', 'FBD');
  p.wires.pop();
  const j = job(p, 'plc-choice'),
    partial = await gradeJob(j, { root });
  assert.equal(partial.points, 9);
  assert.equal(grade(p).score, partial.points);
  assert.equal((await gradeJob(job(p, 'plc-lad'), { root })).status, 'program_error');
  assert.equal((await gradeJob({ ...j, projectJson: '{}' }, { root })).status, 'unsupported');
  assert.equal((await gradeJob({ ...j, contractHash: '0'.repeat(64) }, { root })).status, 'unsupported');
});

test('lost replies on both save and lock are retried using the same revision, document and request keys', async () => {
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: new URL('https://example.test/labosv2/'),
  });
  const cache = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: cacheStorage() });
  function cacheStorage() {
    return {
      setItem: (k: string, v: string) => cache.set(k, v),
      getItem: (k: string) => cache.get(k) ?? null,
      removeItem: (k: string) => cache.delete(k),
    };
  }
  const p = solution('PLC02', 'FBD');
  let locked = false,
    revision = 1,
    savedKey = '',
    finishKey = '',
    loseSave = true,
    loseFinish = true;
  const snapshot = () => ({
    snapshot: {
      revision,
      project: { ...p, id: 'test-doc', target: 'plc-choice' },
      grading: { status: 'queued' },
    },
    student: { id: 9 },
    attempt: { studentId: 9, id: 8, status: locked ? 'locked' : 'in_progress' },
    assignment: { id: 7, target: 'plc-choice', task: { definition: {} } },
    submission: locked ? { id: 44, word: { name: 'pokus.docx' } } : null,
  });
  const api = {
    session: async (id?: number) => {
      if (id !== undefined) assert.equal(id, 9);
      return { user: { id: 9, role: 'student' } };
    },
    request: async (action: string, body: any) => {
      if (action === 'begin-attempt') return snapshot();
      if (action === 'save-work') {
        assert.equal(body.expectedRevision, 1);
        assert.equal(body.project.id, 'test-doc');
        assert.equal(body.project.language, 'FBD');
        if (savedKey) assert.equal(savedKey, body.requestKey);
        else {
          savedKey = body.requestKey;
          revision++;
        }
        if (loseSave) {
          loseSave = false;
          throw Error('prekid veze nakon spremanja');
        }
        return { saved: { revision } };
      }
      assert.equal(action, 'finish-attempt');
      assert.equal(body.expectedRevision, 2);
      assert.equal(body.word.name, 'pokus.docx');
      if (finishKey) assert.equal(finishKey, body.requestKey);
      else {
        finishKey = body.requestKey;
        locked = true;
      }
      if (loseFinish) {
        loseFinish = false;
        throw Error('prekid veze nakon zaključavanja');
      }
      return snapshot();
    },
  };
  const { state } = await openSchoolPanel(7, api as unknown as SchoolApi);
  assert.ok(state);
  await queueSchoolProject(state, p, true, { name: 'pokus.docx', base64: 'test' });
  await assert.rejects(queueSchoolProject(state, p, false), /već čeka/);
  await assert.rejects(deliverSchoolProject(state.key, api), /spremanja/);
  await assert.rejects(deliverSchoolProject(state.key, api), /zaključavanja/);
  assert.equal((await schoolRecord(state.key))?.pending?.savedRevision, 2);
  const confirmed = await deliverSchoolProject(state.key, api);
  assert.equal(confirmed?.locked, true);
  assert.equal(confirmed?.submissionId, 44);
  assert.equal(confirmed?.pending, undefined);
  assert.equal(revision, 2);
  assert.notEqual(savedKey, finishKey);
});
