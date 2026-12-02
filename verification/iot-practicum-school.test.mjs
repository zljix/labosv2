import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {unzipSync, strFromU8} from 'fflate';
import {schoolFixture} from './school-http-fixture.mjs';

const require = createRequire(import.meta.url);
const {chromium, expect} = require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test('IoT 2 · izvedeni pokusi do nastavničke snimke i ocjene', {timeout: 200000}, async t => {
  const f = await schoolFixture(t);
  const teacher = await f.make('field.teacher', 'teacher');
  const pupils = [await f.make('field.mobile'), await f.make('field.desktop')];
  async function teacherCall(action, data, status = 200) {
    const r = await teacher.client.call(action, data);
    assert.equal(r.status, status, r.text);
    return r.json;
  }
  const {class: group} = await teacherCall('create-class', {name:'4.f · IoT 2', schoolYear:'2028/2029'}, 201);
  const csv = ['username;displayName', ...pupils.map(({user}) => user.username + ';' + user.displayName)].join('\n');
  const roster = {classId:group.id, csv};
  const {previewToken} = await teacherCall('preview-students', roster);
  await teacherCall('import-students', {...roster, previewToken, linkExisting:true});

  const browser = await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());
  async function enter(user, width) {
    const page = await browser.newPage({viewport:{width, height:844}});
    const api = f.origin + '/api/index.php?action=';
    const session = await (await page.request.get(api + 'session')).json();
    const res = await page.request.post(api + 'login', {
      headers:{'X-CSRF-Token':session.csrfToken, Origin:f.origin},
      data:{username:user.username, password:f.password}
    });
    assert.equal(res.status(), 200, await res.text());
    return page;
  }
  const review = await enter(teacher.user, 1280);
  const path='iot2', pupil=pupils[0], p=await enter(pupils[0].user,390);
  p.on('dialog',dialog=>dialog.accept());
  for(const [unit,a,b] of [
    ['I1.1','Čitaj uređaje','Stvori uređaj P3'],
    ['I1.2','Dodaj mjerenje za P1','Dodaj mjerenje za P2'],
    ['I3.2','Čitaj mjerenja za P1','Čitaj mjerenja za P2'],
    ['I3.3','Raspon 1000–2000 ms','Raspon 3000–3500 ms'],
    ['I3.4','Raspon 1000–2000 ms','Raspon 1000–2000 ms'],
    ['I4.2','Pregled','Dodaj P3 s lokacijom'],
    ['I6.2','Temperatura 24,5 °C','Temperatura kao tekst'],
    ['I12.3','/mjerenja/1','Raspon bez uzoraka']
  ]){
    const {task}=await teacherCall('publish-task',{taskKey:path+'/'+unit},201);
    const {assignment}=await teacherCall('create-assignment',{taskVersionId:task.id,classId:group.id,target:'postaja4'},201);
    const btn=name=>p.getByRole('button',{name,exact:true});
    await p.goto(f.origin+'/?putanja=iot2&vjezba='+unit+'&schoolAssignment='+assignment.id);
    const prediction='Predviđam promjenu nakon ponovljenog pokusa.';
    await p.getByLabel('Moje predviđanje prije pokusa A').fill(prediction);
    await btn('Učitaj početni primjer s dva mjerenja').click();
    await expect(p.getByRole('heading',{name:'mjerenja · 2 prikazanih redaka'})).toBeVisible();
    for(const [slot,label] of [['A',a],['B',b]]){
      if(unit==='I4.2' && slot==='A'){
        await btn('Ponovno otvori bazu i pregledaj migraciju').click();
      }else{
        if(unit==='I4.2')await btn('Primijeni migraciju').click();
        if(unit==='I3.4' && slot==='B')await btn('Ponovno otvori bazu i pregledaj migraciju').click();
        await p.getByRole('group',{name:'Primjeri za ovaj dvosat'}).getByRole('button',{name:label,exact:true}).click();
        await btn(Number(unit.slice(1).split('.')[0])<=5?'Pokreni pokus ORM-a':'Pošalji zahtjev').click();
      }
      await btn('Zabilježi pokus '+slot).click();
    }
    const pending=p.waitForEvent('download');
    await btn('Preuzmi Word zapisnik').click();
    const word=await readFile(await (await pending).path());
    assert.match(strFromU8(unzipSync(word)['word/document.xml']),/Predviđam promjenu/);
    await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({name:unit+'.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word});
    await btn('Predaj i zaključaj reviziju').click();
    await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
    const run=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    assert.equal(JSON.parse(run.stdout).status,'evaluated');
    await review.goto(f.origin+'/?schoolReview='+group.id+'&schoolExercise='+assignment.id);
    const row=review.getByRole('row').filter({hasText:pupil.user.username});
    await row.getByRole('button',{name:'Pregledaj snimku'}).click();
    const detail=review.locator('.school-work-detail');
    await expect(detail).toContainText(prediction);
    await expect(detail.getByText('Otvori rezultat',{exact:true})).toHaveCount(2);
    await detail.getByText('Otvori rezultat',{exact:true}).last().click();
    await expect(detail.locator('details[open]')).toContainText('mjerenja');
    await expect(detail).toContainText(/10\s*\/\s*10/);
    const attempt=(await teacherCall('class-work&assignmentId='+assignment.id)).rows.find(r=>r.student.id===pupil.user.id).attempt;
    const uploaded=await teacher.client.download('submission-word&id='+attempt.id+'&revision='+attempt.revision);
    assert.deepEqual(uploaded.bytes,word);
    t.diagnostic(unit + ' · provjerena zaključana predaja, 10/10 i Word');
  }
});
