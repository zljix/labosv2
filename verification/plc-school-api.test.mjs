import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { schoolFixture } from './school-http-fixture.mjs';
import { referenceProgram, referenceWires } from '../src/plc/exercises.ts';
import { gradeJob } from '../school/grader/official.ts';
import { createR5Project } from '../src/plc/profiles/course-r5.ts';
import { r5Scenarios } from '../src/plc/profiles/grade-r5.ts';
import { initialR5Controls } from '../src/plc/profiles/r5.ts';
import { captureR5Experiment } from '../src/plc/adapters/experiments-r5.ts';
import { diagnostics } from '../src/plc/legacy/r4/course.ts';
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

    const r5Ids=['PLC01','PLC02','PLC03','PLC04','PLC05','PLC10'];
    const privateCall=(action,data)=>{
      const r=f.gradingCommand(action,data);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
    };
    for(const id of r5Ids){
      const task=(await ok(teacher.client.call('publish-task',{taskKey:'plc-r5/'+id}),201)).task;
      assert.equal(task.rubric.profileId,'R5-'+id+'@2');assert.equal(task.rubric.contract.model,'PLC-700-R5');
      assert.equal(task.definition.minutes,90);
      // Exercise all three assignment targets on the two changed contracts;
      // the other four also complete a real PHP/MySQL submission.
      const targets=['PLC02','PLC10'].includes(id)?['plc-lad','plc-fbd','plc-choice']:['plc-choice'];
      for(const target of targets){
        const assignment=(await ok(teacher.client.call('create-assignment',{classId:c.id,taskVersionId:task.id,target}),201)).assignment;
        const w=await ok(student.client.call('begin-attempt',{assignmentId:assignment.id}));
        const initial=w.snapshot.project,attemptId=w.attempt.id,language=target==='plc-lad'?'LAD':'FBD';
        assert.equal(initial.model,'PLC-700-R5');assert.equal(initial.rubric,2);assert.equal(initial.version,2);
        // Missing A/B must not lock a new R5 attempt.
        await ok(student.client.call('finish-attempt',{attemptId,expectedRevision:1,requestKey:randomUUID(),needsEvidence:true}),422);
        let p=createR5Project(id,language,true),d=diagnostics[id];
        p.prediction={output:d.expected[0],lamp:d.expected[1],terminal:d.terminal};
        for(const [slot,n] of [['A',id==='PLC10'?1:0],['B',id==='PLC10'?2:1]]){
          let controls={...initialR5Controls(),main:true,s0:true};
          const events=r5Scenarios(id)[n].steps.map(s=>{
            controls={...controls,...s.set};return {controls:{...controls},cycles:s.cycles};
          });
          p=captureR5Experiment({...p,events},slot);
        }
        const project={...p,id:initial.id,target:initial.target},body={attemptId,expectedRevision:1,requestKey:randomUUID(),project};
        for(const invalid of [{...project,model:'PLC-700-R4',version:1,rubric:1},
          {...project,engineVersion:'unknown'},{...project,scanMs:50},{...project,wires:[['L1','I9']]},
          {...project,events:[{controls:{...initialR5Controls(),p1:11},cycles:1}]},
          {...project,experiments:{...project.experiments,B:{...project.experiments.B,events:[]}}}]){
          await ok(student.client.call('save-work',{...body,requestKey:randomUUID(),project:invalid}),422);
        }
        if(target!=='plc-choice')await ok(student.client.call('save-work',{...body,requestKey:randomUUID(),project:{...project,language:language==='LAD'?'FBD':'LAD'}}),422);
        const saved=(await ok(student.client.call('save-work',body))).saved;
        assert.equal(saved.revision,2);
        assert.equal((await ok(student.client.call('save-work',body))).saved.revision,2);
        const lock={attemptId,expectedRevision:2,requestKey:randomUUID(),word};
        const closed=await ok(student.client.call('finish-attempt',lock));
        assert.equal(closed.attempt.status,'locked');
        assert.equal((await ok(student.client.call('finish-attempt',lock))).submission.id,closed.submission.id);
        await ok(student.client.call('save-work',{...body,expectedRevision:2,requestKey:randomUUID()}),409);
        let found=false;
        for(let i=0;i<30;i++){
          const {job}=privateCall('claim');if(!job)break;
          const report=await gradeJob(job,{root:process.cwd()});
          privateCall('complete',{jobId:job.jobId,lease:job.lease,report});
          if(job.attemptId===attemptId&&job.revision===2){
            assert.equal(report.points,10,JSON.stringify(report));assert.equal(report.provenance.model,'PLC-700-R5');found=true;break;
          }
        }
        assert.ok(found,'R5 submitted revision evaluated');
        const seen=await ok(teacher.client.call('attempt&id='+attemptId));
        assert.equal(seen.snapshot.grading.points,10);assert.equal(seen.snapshot.project.model,'PLC-700-R5');
        assert.deepEqual(seen.snapshot.project.experiments,project.experiments);
        if(id==='PLC10'&&target==='plc-choice'){
          const next=await ok(teacher.client.call('reopen-attempt',{attemptId,submissionId:closed.submission.id,
            reason:'Dopuni oba traga.',requestKey:randomUUID()}));
          assert.notEqual(next.attempt.id,attemptId);assert.equal(next.snapshot.project.model,'PLC-700-R5');
          assert.deepEqual(next.snapshot.project.experiments,project.experiments);
          assert.equal((await ok(teacher.client.call('attempt&id='+attemptId))).attempt.status,'locked');
        }
      }
    }
    for(const prior of priorR4){
      const saved=await ok(teacher.client.call('attempt&id='+prior.attemptId));
      assert.equal(saved.snapshot.revision,prior.revision);assert.equal(saved.snapshot.contentHash,prior.hash);
      assert.equal(saved.submission.id,prior.submission);assert.equal(saved.snapshot.grading.points,prior.points);
      assert.equal(saved.snapshot.project.model,'PLC-700-R4');assert.equal(saved.snapshot.project.rubric,1);
    }
  },
);
