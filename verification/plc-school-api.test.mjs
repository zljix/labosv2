import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { schoolFixture } from './school-http-fixture.mjs';
import { referenceProgram, referenceWires } from '../src/plc/exercises.ts';
import { gradeJob } from '../school/grader/official.ts';

test(
  'PLC assignment, immutable language, server grading, Word receipt and teacher reopening in PHP and SQL',
  { timeout: 180000 },
  async (t) => {
    const f = await schoolFixture(t),
      teacher = await f.make('plc.teacher', 'teacher'),
      student = await f.make('plc.student');
    const ok = async (p, status = 200) => {
      const response = await p;
      assert.equal(response.status, status, response.text);
      return response.json;
    };
    const c = (
      await ok(teacher.client.call('create-class', { name: 'PLC test', schoolYear: '2026/2027' }), 201)
    ).class;
    const csv = 'username;displayName\n' + student.user.username + ';' + student.user.displayName;
    const plan = await ok(teacher.client.call('preview-students', { classId: c.id, csv }));
    await ok(
      teacher.client.call('import-students', {
        classId: c.id,
        csv,
        previewToken: plan.previewToken,
        linkExisting: true,
      }),
    );
    const task = (await ok(teacher.client.call('publish-task', { taskKey: 'plc-r4/PLC02' }), 201)).task;
    const word = {
      name: 'E06.docx',
      base64: Buffer.from(
        zipSync({
          '[Content_Types].xml': strToU8(
            '<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
          ),
          'word/document.xml': strToU8(
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>',
          ),
        }),
      ).toString('base64'),
    };
    for (const target of ['plc-lad', 'plc-fbd', 'plc-choice']) {
      const a = (
        await ok(
          teacher.client.call('create-assignment', { classId: c.id, taskVersionId: task.id, target }),
          201,
        )
      ).assignment;
      const w = await ok(student.client.call('begin-attempt', { assignmentId: a.id }));
      const project = w.snapshot.project,
        attemptId = w.attempt.id;
      project.program = referenceProgram('PLC02');
      project.wires = referenceWires('PLC02');
      project.prediction = { output: '1', lamp: '0', terminal: 'H1-' };
      project.language = target === 'plc-lad' ? 'LAD' : 'FBD';
      const body = { attemptId, expectedRevision: 1, requestKey: randomUUID(), project };
      if (target !== 'plc-choice')
        await ok(
          student.client.call('save-work', {
            ...body,
            project: { ...project, language: project.language === 'LAD' ? 'FBD' : 'LAD' },
          }),
          422,
        );
      const r = (await ok(student.client.call('save-work', body))).saved;
      assert.equal(r.revision, 2);
      assert.equal((await ok(student.client.call('save-work', body))).saved.revision, 2);
      const lock = { attemptId, expectedRevision: 2, requestKey: randomUUID(), word };
      const closed = await ok(student.client.call('finish-attempt', lock));
      assert.equal(closed.attempt.status, 'locked');
      assert.equal(closed.submission.word.name, 'E06.docx');
      assert.equal((await ok(student.client.call('finish-attempt', lock))).submission.id, closed.submission.id);
      assert.equal(
        (await ok(teacher.client.call('attempt&id=' + attemptId))).snapshot.project.language,
        project.language,
      );
      const privateCall = (action, data) => {
        const r = f.gradingCommand(action, data);
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
      };
      let found = false;
      for (let i = 0; i < 8; i++) {
        const result = privateCall('claim');
        if (!result.job) break;
        const job = result.job,
          report = await gradeJob(job, { root: process.cwd() });
        privateCall('complete', { jobId: job.jobId, lease: job.lease, report });
        if (job.attemptId === attemptId && job.revision === 2) {
          assert.equal(report.points, 10);
          found = true;
          break;
        }
      }
      assert.ok(found);
      const seen = await ok(teacher.client.call('attempt&id=' + attemptId));
      assert.equal(seen.snapshot.grading.points, 10);
      const next = await ok(
        teacher.client.call('reopen-attempt', {
          attemptId,
          submissionId: closed.submission.id,
          reason: 'Dodaj usporedbu dvaju tragova.',
          requestKey: randomUUID(),
        }),
      );
      assert.notEqual(next.attempt.id, attemptId);
      assert.equal(next.attempt.status, 'in_progress');
      assert.equal(next.snapshot.project.language, project.language);
      assert.equal(
        (await ok(student.client.call('begin-attempt', { assignmentId: a.id }))).attempt.id,
        next.attempt.id,
      );
    }
  },
);
