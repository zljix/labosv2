import {switchYearPart,yearPart,noteFiles,answerFile} from '../src/putanje/yearProject.ts';
import { switchPart, evidenceFile, firstEvidence, firstReportLines } from '../src/dvosati/firstLesson.ts';
import { trialFile, trialSnapshot } from '../src/grading/snapshot.ts';
import { wordLines } from '../src/grade4/report.ts';
import { practicalWork } from './bench-28c-fixture.ts';
import { scenarios, sequenceInputs } from '../src/grade4/scenarios.ts';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { capture } from '../src/grade4/experiments.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { schoolFixture } from './school-http-fixture.mjs';
import { fresh } from '../src/grade4/drafts.ts';
import { byId, humidityUnit } from '../src/grade4/catalog.ts';
import { documentOf } from '../src/grade4/school.ts';
import { report } from '../src/grade4/report.ts';

test(
  'distinct fourth-year assignments, saved work, Word, immutable path and teacher review',
  { timeout: 120000 },
  async (t) => {
    const f = await schoolFixture(t),
      teacher = await f.make('g4.teacher', 'teacher'),
      student = await f.make('g4.student');
    const ok = async (p, status = 200) => {
      const r = await p;
      assert.equal(r.status, status, r.text);
      return r.json;
    };
    const c = (
      await ok(teacher.client.call('create-class', { name: '4. razred', schoolYear: '2028/2029' }), 201)
    ).class;
    const csv = 'username;displayName\n' + student.user.username + ';' + student.user.displayName;
    const preview = await ok(teacher.client.call('preview-students', { classId: c.id, csv }));
    await ok(
      teacher.client.call('import-students', {
        classId: c.id,
        csv,
        previewToken: preview.previewToken,
        linkExisting: true,
      }),
    );
    function drain() {
      for (let i = 0; i < 12; i++) {
        const run = spawnSync(process.execPath, [join(f.pkg, 'tools/grade-once.mjs')], {
          cwd: f.pkg,
          env: { ...f.env, LAB_SCHOOL_CONFIG: f.configPath },
          encoding: 'utf8',
        });
        assert.equal(run.status, 0, run.stderr);
        const value = JSON.parse(run.stdout);
        if (value.status === 'idle') return;
        assert.equal(value.status, 'evaluated', run.stdout);
      }
      assert.fail('Red provjera nije ispražnjen.');
    }
    if(process.env.LAB_TEST_PRIOR_SCHOOL_ZIP){
      const {cpSync}=await import('node:fs');
      const install=spawnSync('unzip',['-oq',process.env.LAB_TEST_PRIOR_SCHOOL_ZIP,'-d',f.pkg],{encoding:'utf8'});
      assert.equal(install.status,0,install.stderr);
      const oldTask=(await ok(teacher.client.call('publish-task',{taskKey:'us/C4-05'}),201)).task;
      assert.equal(oldTask.rubric.profileId,'28E-us-C4-05@1');
      const oldAssignment=(await ok(teacher.client.call('create-assignment',{taskVersionId:oldTask.id,classId:c.id,target:'micropython'}),201)).assignment;
      const old=await ok(student.client.call('begin-attempt',{assignmentId:oldAssignment.id}));
      old.snapshot.project.files['dvosat-rad.json']=JSON.stringify({answer:'OPEN'});
      const revision=(await ok(student.client.call('save-work',{attemptId:old.attempt.id,expectedRevision:old.snapshot.revision,requestKey:randomUUID(),project:old.snapshot.project}))).saved.revision;
      await ok(student.client.call('finish-attempt',{attemptId:old.attempt.id,expectedRevision:revision,requestKey:randomUUID(),needsEvidence:true}));
      drain();
      const before=await ok(teacher.client.call('attempt&id='+old.attempt.id));
      assert.equal(before.snapshot.grading.points,2);
      cpSync('.build/school-package',f.pkg,{recursive:true});
      const after=await ok(teacher.client.call('attempt&id='+old.attempt.id));
      assert.deepEqual(after.snapshot,before.snapshot);
      assert.deepEqual(after.submission,before.submission);
      const changed=(await ok(teacher.client.call('publish-task',{taskKey:'us/C4-05'}),201)).task;
      assert.equal(changed.rubric.profileId,'29B-us-C4-05@2');
    }
    const manual = (
      await ok(teacher.client.call('publish-task', { taskKey: 'iot2/I14', gradingProfile: null }), 201)
    ).task;
    const manualAssignment = (
      await ok(
        teacher.client.call('create-assignment', {
          taskVersionId: manual.id,
          classId: c.id,
          target: 'postaja4',
        }),
        201,
      )
    ).assignment;
    const earlier = await ok(student.client.call('begin-attempt', { assignmentId: manualAssignment.id }));
    assert.equal(earlier.snapshot.grading.status, 'not_enabled');
    const attempts = [];
    for (const [path, id] of [
      ['iot2', 'Z5.3'],
      ['us2', 'Z5.3'],
      ['iot2', 'I14'],
      ['iot2', 'Z1'],
      ['us2', 'Z1'],
    ]) {
      const task = (await ok(teacher.client.call('publish-task', { taskKey: path + '/' + id }), 201)).task;
      assert.equal(task.rubric.profileId, (id === 'Z5.3' ? '28D-' : '28B-') + path + '-' + id + '@1');
      assert.equal(task.rubric.maxPoints, 10);
      const a = (
        await ok(
          teacher.client.call('create-assignment', {
            taskVersionId: task.id,
            classId: c.id,
            target: 'postaja4',
          }),
          201,
        )
      ).assignment;
      const work = await ok(student.client.call('begin-attempt', { assignmentId: a.id }));
      const d = fresh(path, id);
      d.note = 'Trag ' + path + ' ' + id;
      if (id === 'Z5.3') {
        d.trials = [[65,201,1],[0,201,2],[100,201,3],[101,400,3],[-1,400,3]].map(([value,predictedStatus,predictedCount]) =>
          ({method:'POST',value,predictedStatus,predictedCount}));
        d.trials.push({method:'GET',value:2,predictedStatus:200,predictedCount:3});
        d.interpretation = 'retained';
        d.note = 'Redci 2 i 6 prikazuju isti uzorak od 0 %.';
      }
      if (id === 'I14') {
        d.experiments = { A: capture(d) };
        d.request = { metoda: 'GET', putanja: '/mjerenja/1', tekst: '' };
        d.experiments.B = capture(d);
      }
      if (path === 'iot2' && id === 'Z1') {
        const inputs = sequenceInputs(scenarios.Z1);
        d.experiments = { A: { kind: 'koraci', source: d.source, inputs: inputs.slice(0, 1) } };
        d.source = d.source.replace('u.x <= 250', 'u.x <= 275');
        d.experiments.B = { kind: 'koraci', source: d.source, inputs };
      }
      const payload = {
        attemptId: work.attempt.id,
        expectedRevision: work.snapshot.revision,
        requestKey: randomUUID(),
        project: documentOf(d, work.snapshot.project.id),
      };
      const mixed = structuredClone(payload);
      mixed.project.work.path = path === 'iot2' ? 'us2' : 'iot2';
      await ok(student.client.call('save-work', mixed), 422);
      const saved = (await ok(student.client.call('save-work', payload))).saved;
      assert.equal((await ok(student.client.call('save-work', payload))).saved.revision, saved.revision);
      if (id === 'Z5.3') {
        const resumed = await ok(student.client.call('begin-attempt',{assignmentId:a.id}));
        assert.deepEqual(resumed.snapshot.project.work.trials, d.trials);
      }
      const word = {
        name: id + '-zapisnik.docx',
        base64: Buffer.from(report(d, id === 'Z5.3' ? humidityUnit : byId.get(id))).toString('base64'),
      };
      const finished = await ok(
        student.client.call('finish-attempt', {
          attemptId: work.attempt.id,
          expectedRevision: saved.revision,
          requestKey: randomUUID(),
          word,
        }),
      );
      assert.equal(finished.attempt.status, 'locked');
      drain();
      const seen = await ok(teacher.client.call('attempt&id=' + work.attempt.id));
      const studentScore = (
        await ok(student.client.call('grading&id=' + work.attempt.id + '&revision=' + saved.revision))
      ).grading;
      assert.equal(studentScore.status, 'evaluated');
      assert.equal(studentScore.points, path === 'iot2' || id === 'Z5.3' ? 10 : 0);
      assert.equal(seen.submission.grading.points, studentScore.points);
      assert.equal(seen.snapshot.grading.profileId, task.rubric.profileId);
      assert.deepEqual(
        studentScore.report.criteria.map((c) => c.maxPoints),
        id === 'Z5.3' ? [2,3,3,2] : [3, 3, 2, 2],
      );
      assert.equal(seen.snapshot.project.work.note, d.note);
      assert.equal(seen.submission.word.name, word.name);
      attempts.push(work.attempt.id);
    }
    for (const track of ['iot','us']) {
      const key = track + '/C1-01';
      const task = (await ok(teacher.client.call('publish-task', {taskKey:key}),201)).task;
      assert.equal(task.rubric.profileId,'29A-'+track+'-C1-01@1');
      const assignment = (await ok(teacher.client.call('create-assignment',{
        taskVersionId:task.id,classId:c.id,target:'micropython'
      }),201)).assignment;
      const attempt = await ok(student.client.call('begin-attempt',{assignmentId:assignment.id}));
      const attemptId = attempt.attempt.id;
      const message = 'Moja plocica ' + track;
      const project = attempt.snapshot.project;
      project.files[project.entryFile] = project.files[project.entryFile].replace('Pozdrav iz Labosa',message);
      project.files[trialFile(0)] = trialSnapshot(project);
      project.files[evidenceFile(0)] = message;
      const save = async (project,revision) => (await ok(student.client.call('save-work',{
        attemptId,project,expectedRevision:revision,requestKey:randomUUID()
      }))).saved.revision;
      const firstRevision = await save(project,attempt.snapshot.revision);
      drain();
      assert.equal((await ok(student.client.call('grading&id='+attemptId+'&revision='+firstRevision))).grading.points,4);
      const resumed = await ok(student.client.call('begin-attempt',{assignmentId:assignment.id}));
      const final = resumed.snapshot.project;
      assert.equal(firstEvidence(final,0),message);
      assert.equal(firstEvidence(final,2),'Nedostaje dokaz');
      Object.assign(final.files,switchPart(final));
      const sensor = final.circuit.components.find(c=>c.kind==='ds18b20');
      for(const [i,t,trace] of [[1,25,'25 °C · CLOSE · LED isključena · servo 1 ms'],[2,28,'28 °C · OPEN · LED uključena · servo 2 ms']]){
        final.files[trialFile(i)] = trialSnapshot(final,{[sensor.id]:{temperature:t}});
        final.files[evidenceFile(i)] = trace;
      }
      const revision = await save(final,resumed.snapshot.revision);
      const bytes = Buffer.from(wordLines(firstReportLines(final)));
      await ok(student.client.call('finish-attempt',{attemptId,expectedRevision:revision,requestKey:randomUUID(),
        word:{name:'C1-01.docx',base64:bytes.toString('base64')}}));
      drain();
      const seen = await ok(teacher.client.call('attempt&id='+attemptId));
      assert.equal(seen.attempt.status,'locked');
      assert.deepEqual(firstReportLines(seen.snapshot.project),firstReportLines(final));
      assert.deepEqual(seen.snapshot.grading.report.criteria.map(c=>c.points),[4,3,3]);
      assert.deepEqual((await teacher.client.download('submission-word&id='+attemptId+'&revision='+revision)).bytes,bytes);
    }
    const annualTask=(await ok(teacher.client.call('publish-task',{taskKey:'iot/C1-02'}),201)).task;
    const annualAssignment=(await ok(teacher.client.call('create-assignment',{taskVersionId:annualTask.id,classId:c.id,target:'micropython'}),201)).assignment;
    const annual=await ok(student.client.call('begin-attempt',{assignmentId:annualAssignment.id}));
    let project=annual.snapshot.project;
    const saveYear=async(doc,revision)=>await student.client.call('save-work',{attemptId:annual.attempt.id,expectedRevision:revision,project:doc,requestKey:randomUUID()});
    const invalid=structuredClone(project);invalid.files['zbirka.json']='{}';
    assert.equal((await saveYear(invalid,1)).status,422);
    practicalWork('iot/V1.2',project);project.files[noteFiles[0]]='Napon izmjeren prema GND.';
    const saved=(await ok(saveYear(project,1))).saved;
    drain();
    assert.equal((await ok(student.client.call('grading&id='+annual.attempt.id+'&revision='+saved.revision))).grading.points,4);
    const resumed=await ok(student.client.call('begin-attempt',{assignmentId:annualAssignment.id}));
    project=switchYearPart(resumed.snapshot.project,1);
    practicalWork('iot/V1.3',project);project.files[answerFile]='1,4';project.files[noteFiles[1]]='LED svijetli u zatvorenom krugu.';
    const rev=(await ok(saveYear(project,saved.revision))).saved.revision;
    await ok(student.client.call('finish-attempt',{attemptId:annual.attempt.id,expectedRevision:rev,requestKey:randomUUID(),
      word:{name:'C1-02.docx',base64:Buffer.from(wordLines(noteFiles.map(f=>project.files[f]))).toString('base64')}}));
    drain();
    const seenYear=await ok(teacher.client.call('attempt&id='+annual.attempt.id));
    assert.equal(seenYear.attempt.status,'locked');
    assert.equal(seenYear.snapshot.grading.points,10);
    assert.deepEqual(yearPart(seenYear.snapshot.project,0).files,yearPart(project,0).files);
    assert.equal((await ok(student.client.call('grading&id='+annual.attempt.id+'&revision='+saved.revision))).grading.points,4);
    const benchTask=(await ok(teacher.client.call('publish-task',{taskKey:'iot/V1.5'}),201)).task;
    assert.equal(benchTask.rubric.profileId,'26C-iot-V1.5@2');
    const benchAssignment=(await ok(teacher.client.call('create-assignment',{
      classId:c.id,taskVersionId:benchTask.id,target:'micropython'
    }),201)).assignment;
    const benchAttempt=await ok(student.client.call('begin-attempt',{assignmentId:benchAssignment.id}));
    const practical=practicalWork('iot/V1.5',benchAttempt.snapshot.project);
    const savedBench=(await ok(student.client.call('save-work',{attemptId:benchAttempt.attempt.id,
      expectedRevision:benchAttempt.snapshot.revision,requestKey:randomUUID(),project:practical}))).saved;
    drain();
    const benchGrade=(await ok(student.client.call('grading&id='+benchAttempt.attempt.id+'&revision='+savedBench.revision))).grading;
    assert.deepEqual(benchGrade.report.criteria.map(c=>c.points),[2,1,3,2,2]);

    for(const [version,library] of [[2,'ventil.py'],[3,'vent_model_ucenik.py']]) {
      const task=(await ok(teacher.client.call('publish-task',{
        taskKey:'iot/V4.2', gradingProfile:'26C-iot-V4.2@'+version
      }),201)).task;
      const assignment=(await ok(teacher.client.call('create-assignment',{
        classId:c.id,taskVersionId:task.id,target:'micropython'
      }),201)).assignment;
      const attempt=await ok(student.client.call('begin-attempt',{assignmentId:assignment.id}));
      assert.ok(attempt.snapshot.project.files[library], 'Predložak ' + library + ' za ' + task.rubric.profileId);
    }
    const old = await ok(student.client.call('attempt&id=' + earlier.attempt.id));
    assert.equal(old.snapshot.grading.status, 'not_enabled');
    assert.equal(old.assignment.task.contentHash, manual.contentHash);
    if (process.env.LAB_BROWSER_EXECUTABLE) {
      const { createRequire } = await import('node:module');
      const req = createRequire(import.meta.url);
      const { chromium } = req('../prototypes/avr-offline/ci/node_modules/playwright');
      const { expect } = req('../prototypes/avr-offline/ci/node_modules/playwright/test');
      const browser = await chromium.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE });
      t.after(() => browser.close());
      const context = await browser.newContext(),
        page = await context.newPage(),
        client = context.request;
      const session = await (await client.get(f.origin + '/api/index.php?action=session')).json();
      const login = await client.post(f.origin + '/api/index.php?action=login', {
        headers: { Origin: f.origin, 'X-CSRF-Token': session.csrfToken },
        data: { username: student.user.username, password: f.password },
      });
      assert.equal(login.status(), 200, await login.text());
      const task = (await ok(teacher.client.call('publish-task', { taskKey: 'us2/U2' }), 201)).task;
      const a = (
        await ok(
          teacher.client.call('create-assignment', {
            taskVersionId: task.id,
            classId: c.id,
            target: 'postaja4',
          }),
          201,
        )
      ).assignment;
      await page.goto(f.origin + '/?schoolAssignment=' + a.id + '&putanja=us2&vjezba=U2');
      await page.getByRole('button', { name: 'Izvedi korak' }).click();
      await page.getByRole('button', { name: 'Zabilježi pokus A' }).click();
      await page.getByRole('button', { name: 'Provjeri zadani niz' }).click();
      await page.getByRole('button', { name: 'Zabilježi pokus B' }).click();
      await expect(page.getByText(/3 od 3 provjera/)).toBeVisible();
      await page
        .getByLabel('Predviđanje, opažanja i zaključak')
        .fill('Razmak prihvaćenih bridova je 350 ms.');
      await page.getByRole('button', { name: 'Spremi školsku reviziju' }).click();
      await expect(page.getByText(/Otvoreni pokušaj · revizija 2/)).toBeVisible();
      await page.getByLabel('Popunjeni Word zapisnik').setInputFiles({
        name: 'U2.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: Buffer.from(report(fresh('us2', 'U2'), byId.get('U2'))),
      });
      await page.getByRole('button', { name: 'Predaj i zaključaj reviziju' }).click();
      await expect(page.getByText(/Zaključana predaja · revizija/)).toBeVisible();
      drain();
      await page.reload();
      await expect(page.getByRole('region', { name: 'Moji službeni bodovi' })).toContainText(/10\s*\/\s*10/);
      await page.route('**/api/index.php*', (r) => r.abort('internetdisconnected'));
      await page.reload();
      await expect(page.getByRole('region', { name: 'Moji službeni bodovi' })).toContainText(/10\s*\/\s*10/);
      await expect(page.getByLabel('Predviđanje, opažanja i zaključak')).toBeDisabled();
      await expect(page.getByLabel('Predviđanje, opažanja i zaključak')).toHaveValue(
        'Razmak prihvaćenih bridova je 350 ms.',
      );
    }
    assert.equal(new Set(attempts).size, 5);
  },
);
