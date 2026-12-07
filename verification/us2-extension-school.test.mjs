import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {unzipSync,strFromU8} from 'fflate';
import {schoolFixture} from './school-http-fixture.mjs';

const require=createRequire(import.meta.url);
const {chromium,expect}=require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test('US 2 · saved partial workshop, new browser, locked submission and teacher Word', {timeout:140000}, async t=>{
  const f=await schoolFixture(t);
  const teacher=await f.make('us2.teacher','teacher'),student=await f.make('us2.student','student','Učenik US 2');
  async function teacherCall(action,data,status=200) {
    const response=await teacher.client.call(action,data);
    assert.equal(response.status,status,response.json.error?.message);
    return response.json;
  }
  const {class:group}=await teacherCall('create-class',{name:'4.f · US 2',schoolYear:'2028/2029'},201);
  const roster={classId:group.id,csv:'username;displayName\n'+student.user.username+';Učenik US 2'};
  const {previewToken}=await teacherCall('preview-students',roster);
  await teacherCall('import-students',{...roster,previewToken,linkExisting:true});

  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(()=>browser.close());
  async function enter(user) {
    const page=await browser.newPage({viewport:{width:1280,height:840}});
    const url=f.origin+'/api/index.php?action=';
    const session=await (await page.request.get(url+'session')).json();
    const res=await page.request.post(url+'login',{headers:{'X-CSRF-Token':session.csrfToken,Origin:f.origin},
      data:{username:user.username,password:f.password}});
    assert.equal(res.status(),200);
    return page;
  }
  const review=await enter(teacher.user);
  for(const id of ['U5.4','Z6.6']){
    const packet=id==='Z6.6';
    const descriptor=packet?'Dostava':'Ovlast';
    const {task}=await teacherCall('publish-task',{taskKey:'us2/'+id},201);
    const {assignment}=await teacherCall('create-assignment',{taskVersionId:task.id,classId:group.id,target:'postaja4'},201);
    const url=f.origin+'/?putanja=us2&vjezba='+id+'&schoolAssignment='+assignment.id;
    const label='Predviđanje prije prvog pokusa',prediction='Predviđam opaženi ishod '+id+'.';
    let p=await enter(student.user);
    const click=name=>p.getByRole('button',{name,exact:true}).click();
    await p.goto(url);
    await p.getByLabel(label).fill(prediction);
    await click('Izvedi i zabilježi trag');
    const mark=(packet?4:2);
    await click('Označi redak '+mark+' · A');
    const savedResponse=p.waitForResponse(r=>r.url().includes('action=save-work') && r.request().method()==='POST');
    await click('Spremi školsku reviziju');
    const saved=await (await savedResponse).json();
    assert.ok(saved.saved?.revision>0,saved.error?.message);
    const fromServer=await student.client.call('begin-attempt',{assignmentId:assignment.id});
    assert.equal(fromServer.json.snapshot.project.work.traceWorksheet.prediction,prediction);
    assert.equal(fromServer.json.snapshot.project.work.traceWorksheet.selected.A,mark-1);
    await p.context().close();

    // A new browser context has neither the previous IndexedDB draft nor its cookies.
    p=await enter(student.user);
    await p.goto(url);
    await expect(p.getByLabel(label)).toHaveValue(prediction);
    await expect(p.getByRole('button',{name:'Označi redak '+mark+' · A'})).toHaveAttribute('aria-pressed','true');
    await click('Pokus B');
    if(packet)await p.getByLabel('Pravilo udaljenog pokazivača').selectOption('Najnovije vrijeme mjerenja');
    else await p.getByLabel('Ime na kartici usluge').selectOption('rasvjeta.skola.test');
    await click('Izvedi i zabilježi trag');
    await click('Označi redak '+mark+' · B');
    await click('Neovisna provjera');
    if(!packet){
      await p.getByLabel('Ime na kartici usluge').selectOption('brava.skola.test');
      await p.getByLabel('Lokalni datum u neovisnoj probi isteka').selectOption('2026-11-01');
    }
    await click('Izvedi i zabilježi trag');
    const answers=packet?['08:02','2 08:04','P1-02 08:03']:['ime','ovlast da','2 ne'];
    const inputs=p.getByRole('group',{name:'Tumačenje traga'}).getByRole('textbox');
    for(let i=0;i<answers.length;i++)await inputs.nth(i).fill(answers[i]);
    await expect(p.getByText('Samoprovjera · 10/10 bodova',{exact:true})).toBeVisible();
    const docEvent=p.waitForEvent('download');
    await click('Preuzmi Word zapisnik');
    const word=await readFile(await (await docEvent).path());
    const xml=strFromU8(unzipSync(word)['word/document.xml']);
    for(const text of [prediction,'Pokus A','Pokus B','Neovisna provjera',descriptor])assert.ok(xml.includes(text),text);
    await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({name:id+'.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word});
    await click('Predaj i zaključaj reviziju');
    await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
    await expect(p.getByLabel(label)).toBeDisabled();
    await expect(p.getByRole('button',{name:'Pokus B',exact:true})).toBeDisabled();
    for(let i=0;i<3;i++){
      const graded=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
      assert.equal(graded.status,0,graded.stderr);
      const state=await student.client.call('begin-attempt',{assignmentId:assignment.id});
      assert.equal(state.json.attempt.status,'locked');
      assert.equal(state.json.snapshot.project.work.unit,id);
      if(state.json.snapshot.grading?.points===10)break;
      assert.ok(i<2,JSON.stringify(state.json.snapshot.grading));
    }
    await review.goto(f.origin+'/?schoolReview='+group.id+'&schoolExercise='+assignment.id);
    await review.getByRole('row').filter({hasText:student.user.username}).getByRole('button',{name:'Pregledaj snimku'}).click();
    const detail=review.locator('.school-work-detail');
    await expect(detail).toContainText('Zaključana predaja #');
    await expect(detail).toContainText(/10\s*\/\s*10/);
    await expect(detail.getByLabel(label)).toHaveValue(prediction);
    await expect(detail.getByRole('table',{name:'Neovisna provjera · odaberi redak za dokaz'})).toContainText(descriptor);
    const teacherFile=review.waitForEvent('download');
    await detail.getByRole('link',{name:/Preuzmi predani Word/}).click();
    assert.deepEqual(await readFile(await (await teacherFile).path()),word);
    await p.context().close();
  }
});
