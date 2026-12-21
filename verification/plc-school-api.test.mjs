import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { schoolFixture } from './school-http-fixture.mjs';
import { referenceProgram, referenceWires } from '../src/plc/exercises.ts';
import { gradeJob } from '../school/grader/official.ts';
import { createR5Project } from '../src/plc/profiles/course-r5.ts';
import { emptyPacking } from '../src/plc/packingWorksheet.ts';

test(
  'PLC assignment, immutable language, server grading, Word receipt and teacher reopening in PHP and SQL',
  { timeout: 240000 },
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
    const priorR4=[];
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
      priorR4.push({attemptId,revision:seen.snapshot.revision,hash:seen.snapshot.contentHash,submission:seen.submission.id,points:seen.snapshot.grading.points});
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

    // The existing R4 PLC10 packing worksheet is an optional additional record,
    // not a reason to reject a previously supported project.
    const r4Packing=(await ok(teacher.client.call('publish-task',{taskKey:'plc-r4/PLC10'}),201)).task;
    const pa=(await ok(teacher.client.call('create-assignment',{classId:c.id,taskVersionId:r4Packing.id,target:'plc-lad'}),201)).assignment;
    const pw=await ok(student.client.call('begin-attempt',{assignmentId:pa.id}));
    const pp={...pw.snapshot.project,packing:{...emptyPacking(),runs:{A:true,B:true}}};
    assert.equal((await ok(student.client.call('save-work',{attemptId:pw.attempt.id,expectedRevision:1,requestKey:randomUUID(),project:pp}))).saved.revision,2);
    assert.deepEqual((await ok(teacher.client.call('attempt&id='+pw.attempt.id))).snapshot.project.packing,pp.packing);

    const catalog = (await ok(teacher.client.call('catalog'))).catalog;
    assert.equal(catalog.entries.filter(e => e.set === 'plc-r4').length, 10);
    assert(!catalog.entries.some(e => e.set === 'plc-r5' || e.key.startsWith('plc-r5/')));
    assert(!catalog.gradingProfiles.some(p => p.kind === 'plc-panel-r5' || p.taskKey.startsWith('plc-r5/')));
    for (const id of ['PLC01', 'PLC02', 'PLC03', 'PLC04', 'PLC05', 'PLC10']) {
      const refusal = await ok(teacher.client.call('publish-task', { taskKey: 'plc-r5/' + id }), 422);
      assert.equal(refusal.error.code, 'task_key');
    }

    await t.test('R5 stays read-only across an upgrade, including receipts, grades and Word', async () => {
      const denied = async request => assert.equal((await ok(request, 422)).error.code, 'task_archived');
      const sha = bytes => createHash('sha256').update(bytes).digest('hex');
      const key = 'plc-r5/PLC01';
      const profile = JSON.parse(readFileSync('school/grader/profiles.json', 'utf8')).profiles.find(p => p.taskKey === key);
      const rubric = {
        format: 'labosv2-rubric', version: 1, authority: 'server-verified', checkerVersion: profile.checkerVersion,
        profileId: profile.id, targets: profile.targets, instructions: profile.instructions,
        title: profile.title, criteria: profile.criteria, maxPoints: profile.criteria.reduce((n, x) => n + x.maxPoints, 0),
        taskKey: key, contract: profile.contract,
      };
      const initial = { ...createR5Project('PLC01', 'LAD'), id: 'historical-plc-r5', target: 'plc-lad' };
      const definition = {
        ...task.definition, set: 'plc-r5', key, lessonId: 'PLC01', code: 'PLC01', variantId: 'PLC01', wordHashes: [],
      };
      // Seed only the isolated MySQL fixture. A missing starter must not prevent reading an existing snapshot.
      f.sql('INSERT INTO school_tasks (task_key,last_version) VALUES (?,3)', [key]);
      const taskId = f.sql('SELECT id FROM school_tasks WHERE task_key=?', [key])[0].id;
      const addVersion = (number, frozen) => {
        const fields = [JSON.stringify(frozen), JSON.stringify(rubric), '{}'];
        const versionHash = sha(fields.join('\n'));
        f.sql('INSERT INTO task_versions (task_id,version,definition,rubric,starters,content_hash,published_by) VALUES (?,?,?,?,?,?,?)',
          [taskId, number, ...fields, versionHash, teacher.user.id]);
        const versionId = f.sql('SELECT id FROM task_versions WHERE task_id=? AND version=?', [taskId, number])[0].id;
        return { versionId, versionHash };
      };
      const { versionId, versionHash } = addVersion(1, definition);
      for (const taskVersionId of [
        versionId,
        addVersion(2, { ...definition, set: undefined }).versionId,
        addVersion(3, { ...definition, set: undefined, key: undefined }).versionId,
      ]) {
        await denied(teacher.client.call('create-assignment', { classId: c.id, taskVersionId, target: 'plc-lad' }));
      }
      f.sql('INSERT INTO class_assignments (class_id,task_version_id,target,created_by) VALUES (?,?,?,?)',
        [c.id, versionId, 'plc-lad', teacher.user.id]);
      const assignmentId = f.sql('SELECT id FROM class_assignments WHERE task_version_id=?', [versionId])[0].id;
      await denied(student.client.call('begin-attempt', { assignmentId }));
      assert.equal(f.sql('SELECT COUNT(*) AS n FROM school_attempts WHERE assignment_id=?', [assignmentId])[0].n, 0);

      f.sql('INSERT INTO school_attempts (assignment_id,student_id,current_revision) VALUES (?,?,1)', [assignmentId, student.user.id]);
      const attemptId = f.sql('SELECT id FROM school_attempts WHERE assignment_id=?', [assignmentId])[0].id;
      const raw = JSON.stringify(initial), hash = sha(raw);
      f.sql('INSERT INTO work_snapshots (attempt_id,revision,base_revision,request_key,project,content_hash) VALUES (?,1,0,?,?,?)',
        [attemptId, 'initial-snapshot', raw, hash]);
      const attempted = await ok(student.client.call('begin-attempt', { assignmentId }));
      assert.equal(attempted.attempt.id, attemptId);
      assert.equal(attempted.snapshot.contentHash, hash);
      assert.deepEqual(attempted.snapshot.project, initial);
      const request = { attemptId, expectedRevision: 1, requestKey: randomUUID() };
      await denied(student.client.call('save-work', { ...request, project: initial }));
      await denied(student.client.call('request-grade', request));
      await denied(student.client.call('finish-attempt', { ...request, needsEvidence: true }));
      await denied(student.client.call('finish-attempt', { ...request, word }));
      for (const table of ['school_submissions', 'grading_jobs']) {
        assert.equal(f.sql('SELECT COUNT(*) AS n FROM ' + table + ' WHERE attempt_id=?', [attemptId])[0].n, 0);
      }

      // Restore an earlier submitted revision with its real attachment bytes and a frozen grading report.
      f.sql("UPDATE school_attempts SET status='locked' WHERE id=?", [attemptId]);
      f.sql('INSERT INTO school_submissions (attempt_id,revision,request_key,snapshot_hash,task_version_id,rubric_hash) VALUES (?,1,?,?,?,?)',
        [attemptId, request.requestKey, hash, versionId, versionHash]);
      const submissionId = f.sql('SELECT id FROM school_submissions WHERE attempt_id=?', [attemptId])[0].id;
      const bytes = Buffer.from(word.base64, 'base64');
      f.sql('INSERT INTO collection_documents (submission_id,filename,sha256,byte_count,document) VALUES (?,?,?,?,UNHEX(?))',
        [submissionId, word.name, sha(bytes), bytes.length, bytes.toString('hex')]);
      f.sql("INSERT INTO grading_jobs (attempt_id,revision,request_key,checker_version,profile_id,rubric_hash,snapshot_hash,stimulus_seed,status,report) VALUES (?,1,?,?,?,?,?,?,'evaluated',?)",
        [attemptId, randomUUID(), profile.checkerVersion, profile.id, versionHash, hash, sha('seed'), JSON.stringify({ points: 8 })]);
      const archived = await ok(teacher.client.call('attempt&id=' + attemptId));
      assert.equal(archived.attempt.status, 'locked');
      assert.equal(archived.snapshot.contentHash, hash);
      assert.deepEqual(archived.snapshot.project, initial);
      assert.equal(archived.assignment.task.rubric.profileId, profile.id);
      assert.equal(archived.submission.grading.points, 8);
      assert.equal(archived.submission.word.sha256, sha(bytes));
      const receipt = await ok(student.client.call('finish-attempt', { ...request, word }));
      assert.equal(receipt.submission.id, submissionId);
      const conflict = await ok(student.client.call('finish-attempt', { ...request, needsEvidence: true }), 409);
      assert.equal(conflict.error.code, 'word_conflict');
      await denied(teacher.client.call('reopen-attempt', { attemptId, submissionId, requestKey: randomUUID(), reason: 'Test arhive' }));
      const history = await ok(student.client.call('attempt-history&id=' + attemptId));
      assert.deepEqual(history.attempts.map(x => x.submission.id), [submissionId]);
      const download = await teacher.client.download('submission-word&id=' + attemptId + '&revision=1');
      assert.equal(download.status, 200);
      assert.deepEqual(download.bytes, bytes);
      assert.equal(f.sql('SELECT COUNT(*) AS n FROM work_snapshots WHERE attempt_id=?', [attemptId])[0].n, 1);
      await ok(teacher.client.call('assignment-availability', { assignmentId, available: false }));
      await denied(teacher.client.call('assignment-availability', { assignmentId, available: true }));
      await ok(student.client.call('attempt&id=' + attemptId), 403);
      const hidden = await ok(teacher.client.call('attempt&id=' + attemptId));
      assert.deepEqual(hidden.submission, archived.submission);
      assert.deepEqual(hidden.snapshot, archived.snapshot);
    });
    for(const prior of priorR4){
      const saved=await ok(teacher.client.call('attempt&id='+prior.attemptId));
      assert.equal(saved.snapshot.revision,prior.revision);assert.equal(saved.snapshot.contentHash,prior.hash);
      assert.equal(saved.submission.id,prior.submission);assert.equal(saved.snapshot.grading.points,prior.points);
      assert.equal(saved.snapshot.project.model,'PLC-700-R4');assert.equal(saved.snapshot.project.rubric,1);
    }
  },
);
