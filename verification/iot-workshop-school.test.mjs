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

test('IoT 2 · obnovljena školska revizija, jedna zaključana predaja, provjera i nastavnički pregled', {timeout:140000},async t=>{
  const f=await schoolFixture(t);
  const teacher=await f.make('iot.teacher','teacher'),student=await f.make('iot.student','student','Učenik IoT 2');
  async function teacherCall(action,data,status=200){
    const res=await teacher.client.call(action,data);assert.equal(res.status,status,res.text);return res.json;
  }
  const {class:group}=await teacherCall('create-class',{name:'4.f · IoT 2',schoolYear:'2028/2029'},201);
  const roster={classId:group.id,csv:'username;displayName\n'+student.user.username+';Učenik IoT 2'};
  const {previewToken}=await teacherCall('preview-students',roster);
  await teacherCall('import-students',{...roster,previewToken,linkExisting:true});
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE||undefined});
  t.after(()=>browser.close());
  async function enter(user){
    const p=await browser.newPage({viewport:{width:1280,height:840}});
    const url=f.origin+'/api/index.php?action=';
    const session=await (await p.request.get(url+'session')).json();
    const res=await p.request.post(url+'login',{headers:{'X-CSRF-Token':session.csrfToken,Origin:f.origin},data:{username:user.username,password:f.password}});
    assert.equal(res.status(),200);return p;
  }
  const review=await enter(teacher.user);
  for(const [id,initial,solution] of [['Z2.5','25','Udio vremena'],['I4.3','0','for (const [id,zona] of ulaz.karta) await uredaji.update(id,{zona});']]){
    const {task}=await teacherCall('publish-task',{taskKey:'iot2/'+id},201);
    const {assignment}=await teacherCall('create-assignment',{taskVersionId:task.id,classId:group.id,target:'postaja4'},201);
    const url=f.origin+'/?putanja=iot2&vjezba='+id+'&schoolAssignment='+assignment.id;
    let p=await enter(student.user);
    const click=name=>p.getByRole('button',{name,exact:true}).click();
    const traces=()=>p.getByRole('table',{name:'Trag izvođenja',exact:true}).locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,x=>x.textContent)));
    await p.goto(url);await p.getByLabel(/Predviđanje za A/).fill(initial);await click('Izvedi i spremi A');
    await expect(p.getByText('Trag izvođenja',{exact:true})).toBeVisible();
    const a=await traces();
    const response=p.waitForResponse(r=>r.url().includes('action=save-work')&&r.request().method()==='POST');
    await click('Spremi školsku reviziju');assert.ok((await (await response).json()).saved.revision>0);
    await p.context().close();p=await enter(student.user);await p.goto(url);
    await expect(p.getByLabel(/Predviđanje za A/)).toHaveValue(initial);
    await expect(p.getByLabel(/Predviđanje za A/)).toBeDisabled();
    if(id.startsWith('Z'))await p.getByLabel('Pravilo pokusa').selectOption(solution);
    else await p.getByLabel('Moj program · TypeScript').fill(solution);
    await click('Ponovi iste ulaze i spremi B');await expect(p.getByLabel('Prikaži trag')).toHaveValue('B');
    const b=await traces();
    await click('Pokreni neovisnu provjeru');await expect(p.getByLabel('Prikaži trag')).toHaveValue('N');
    await p.getByLabel('Očitano u pokusu A').fill(a[0][3]);await p.getByLabel('Očitano u pokusu B').fill(b[0][3]);
    const differs=(r,i)=>b[i] && r[1]===b[i][1] && r[3]!==b[i][3];
    let row=a.findIndex((r,i)=>i>0&&differs(r,i));if(row<0)row=a.findIndex(differs);
    await p.getByLabel(/Prvi različiti redak/).selectOption(String(row));
    await p.getByPlaceholder(/Koji si podatak/).fill('Usporedio sam oba traga i provjerio kontrolni slučaj.');
    await click('Provjeri rad prema rubrici');await expect(p.getByText('Samoprovjera · 10/10 bodova',{exact:true})).toBeVisible();
    const doc=p.waitForEvent('download');await click('Preuzmi Word zapisnik');
    const word=await readFile(await (await doc).path());
    const xml=strFromU8(unzipSync(word)['word/document.xml']);
    for(const text of ['Pokus A','Pokus B','Neovisna provjera',a[0][1]])assert.ok(xml.includes(text));
    await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({name:id+'.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word});
    await p.context().setOffline(true);
    await click('Predaj i zaključaj reviziju');
    const retryButton=p.getByRole('button',{name:'Ponovi slanje zahtjeva',exact:true});
    await expect(retryButton).toBeEnabled();
    await p.context().setOffline(false);
    const post=p.waitForResponse(r=>r.url().includes('action=finish-attempt')&&r.request().method()==='POST');
    await retryButton.click();await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
    const sent=await post,requestBody=sent.request().postDataJSON();assert.equal(sent.status(),200);
    const sealed=await sent.json();
    const repeat=await student.client.call('finish-attempt',requestBody);assert.equal(repeat.status,200,repeat.text);
    assert.equal(repeat.json.submission.id,sealed.submission.id);
    assert.equal(f.sql('SELECT COUNT(*) AS n FROM school_submissions WHERE attempt_id=?',[requestBody.attemptId])[0].n,1);
    await expect(p.getByLabel('Očitano u pokusu B')).toBeDisabled();
    const graded=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});assert.equal(graded.status,0,graded.stderr);
    const state=await student.client.call('begin-attempt',{assignmentId:assignment.id});
    assert.equal(state.json.attempt.status,'locked');
    assert.equal(state.json.snapshot.grading?.points,10,JSON.stringify(state.json.snapshot.grading));
    await review.goto(f.origin+'/?schoolReview='+group.id+'&schoolExercise='+assignment.id);
    await review.getByRole('row').filter({hasText:student.user.username}).getByRole('button',{name:'Pregledaj snimku'}).click();
    const detail=review.locator('.school-work-detail');
    await expect(detail).toContainText(/10\s*\/\s*10/);
    await expect(detail.getByLabel(/Predviđanje za A/)).toHaveValue(initial);
    await detail.getByLabel('Prikaži trag').selectOption('B');
    await expect(detail.getByRole('table',{name:'Trag izvođenja'})).toContainText(b[0][1]);
    const filed=review.waitForEvent('download');await detail.getByRole('link',{name:/Preuzmi predani Word/}).click();
    assert.deepEqual(await readFile(await (await filed).path()),word);
    await p.context().close();
  }
});
