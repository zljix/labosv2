import test from 'node:test';
import {prepareStationWork} from './station-fixture';
import type {StationId} from '../src/network/stationLab';
import {prepareMqttWork} from './mqtt-fixture';
import type {MqttId} from '../src/network/mqttLab';
import assert from 'node:assert/strict';
import { cpSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { schoolFixture } from './school-http-fixture.mjs';
import { prepareCourseWork } from './http-course-fixture';
import { httpRecipe } from './http-fixture';
import { gradeJob } from '../school/grader/official';
import { trialSnapshot } from '../src/grading/snapshot';

const exercise = process.env.LAB_HTTP_COURSE_UPGRADE ?? 'V2.1';
const station=process.env.LAB_STATION_UPGRADE==='1';
const broker=process.env.LAB_MQTT_UPGRADE==='1';
const current=broker && exercise==='V2.3'?3:2;
const previous=current-1;
if (!(station?['V4.4','V4.5','V4.6']:broker?['V2.3','V2.S','V2.4','V2.5','V2.6']:['V2.1', 'V2.2', 'V2.3']).includes(exercise)) throw Error('Odaberi jednu školsku vježbu.');

test(
  exercise + ' preserves a frozen previous assignment, submits a new Word and locks the replay score',
  {
    skip: !process.env.LAB_PREVIOUS_SCHOOL_PACKAGE || !process.env.LAB_TEST_DB_DSN,
    timeout: 180000,
  },
  async (t) => {
    const f = await schoolFixture(t),
      teacher = await f.make('http.teacher', 'teacher'),
      student = await f.make('http.student'),
      other = await f.make('http.second');
    const ok = async (p: any, status = 200) => {
      const r = await p;
      assert.equal(r.status, status, r.text);
      return r.json;
    };
    const group = (
      await ok(
        teacher.client.call('create-class', { name: exercise + ' pokus', schoolYear: '2026/2027' }),
        201,
      )
    ).class;
    const csv =
      'username;displayName\n' +
      [student, other].map((u) => u.user.username + ';' + u.user.displayName).join('\n');
    const preview = await ok(teacher.client.call('preview-students', { classId: group.id, csv }));
    await ok(
      teacher.client.call('import-students', {
        classId: group.id,
        csv,
        previewToken: preview.previewToken,
        linkExisting: true,
      }),
    );
    const publish = async (version: number, target: string) => {
      const task = (
        await ok(
          teacher.client.call('publish-task', {
            taskKey: 'iot/' + exercise,
            gradingProfile: '26C-iot-' + exercise + '@' + version,
          }),
          201,
        )
      ).task;
      return (
        await ok(
          teacher.client.call('create-assignment', { classId: group.id, taskVersionId: task.id, target }),
          201,
        )
      ).assignment;
    };
    const record = async (assignment: any, version: number, target: string) => {
      const attempt = await ok(student.client.call('begin-attempt', { assignmentId: assignment.id }));
      const id = attempt.attempt.id,
        project = attempt.snapshot.project;
      if(station && version===current){prepareStationWork(project,exercise as StationId);}
      else if (broker && version===current){prepareMqttWork(project,exercise as MqttId);}
      else if (version === 2 && exercise !== 'V2.1') {
        prepareCourseWork(project, exercise);
      } else {
        const capture = JSON.parse(trialSnapshot(project));
        if (version === 2) {
          capture.network = httpRecipe(project);
          project.files['odgovor-provjere.txt'] = '3';
        }
        project.files['pokus-prije.json'] = JSON.stringify(capture);
      }
      const saved = (
        await ok(
          student.client.call('save-work', {
            attemptId: id,
            expectedRevision: 1,
            requestKey: randomUUID(),
            project,
          }),
        )
      ).saved;
      assert.equal(saved.revision, 2);
      await ok(
        student.client.call('request-grade', {
          attemptId: id,
          expectedRevision: 2,
          requestKey: randomUUID(),
        }),
      );
      const cmd = (action: string, input?: unknown) => {
        const r = f.gradingCommand(action, input);
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
      };
      let verified = false;
      for (let n = 0; n < 8; n++) {
        const job = cmd('claim').job;
        if (!job) break;
        const report = await gradeJob(job, { root: process.cwd() });
        cmd('complete', { jobId: job.jobId, lease: job.lease, report });
        if (job.attemptId === id && job.revision === 2) {
          assert.equal(report.points, version === 1 ? 3 : 10, JSON.stringify(report));
          verified = true;
          break;
        }
      }
      assert(verified);
      const edition = target === 'micropython' ? 'MicroPython' : 'Arduino';
      const parts = unzipSync(
        readFileSync(
          'public/zbirke/' +
            exercise.replace('.', '_') +
            '/LV_' +
            exercise.replace('.', '_') +
            '_' +
            edition +
            '_v' +
            (station && version===current?'17':broker && version===current?'16':version === 1 ? '14' : '15') +
            '.docx',
        ),
      );
      parts['word/document.xml'] = strToU8(
        strFromU8(parts['word/document.xml']).replace(
          '<w:sectPr',
          '<w:p><w:r><w:t>Moj pokus s oznakom u07.</w:t></w:r></w:p><w:sectPr',
        ),
      );
      const bytes = Buffer.from(zipSync(parts)),
        word = {
          name: exercise.replace('.','_')+'_Pokus.docx',
          mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          base64: bytes.toString('base64'),
        };
      const locked = await ok(
        student.client.call('finish-attempt', {
          attemptId: id,
          expectedRevision: 2,
          word,
          requestKey: randomUUID(),
        }),
      );
      assert.equal(locked.attempt.status, 'locked');
      const teacherView = await ok(teacher.client.call('attempt&id=' + id));
      assert.equal(teacherView.submission.grading.points, version === 1 ? 3 : 10);
      assert.deepEqual(
        (await teacher.client.download('submission-word&id=' + id + '&revision=2')).bytes,
        bytes,
      );
      return locked;
    };
    cpSync(process.env.LAB_PREVIOUS_SCHOOL_PACKAGE!, f.pkg, { recursive: true, force: true });
    const old = await publish(previous, 'micropython'),
      open = await ok(other.client.call('begin-attempt', { assignmentId: old.id }));
    const locked = await record(old, previous, 'micropython');
    cpSync('.build/school-package', f.pkg, { recursive: true, force: true });
    assert.equal(f.command('migrate').status, 0);
    const stillOpen = await ok(other.client.call('begin-attempt', { assignmentId: old.id }));
    assert.equal(stillOpen.assignment.task.rubric.profileId, '26C-iot-' + exercise + '@'+previous);
    assert.equal(stillOpen.snapshot.contentHash, open.snapshot.contentHash);
    for (const target of ['micropython', 's3-cpp']) await record(await publish(current, target), current, target);
    const preserved = await ok(student.client.call('attempt&id=' + locked.attempt.id));
    assert.equal(preserved.submission.grading.points, previous===1?3:10);
    assert.equal(preserved.submission.id, locked.submission.id);
  },
);
