import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {unzipSync, strFromU8} from 'fflate';
import {schoolFixture} from './school-http-fixture.mjs';
import {calibrateScreen} from './touch-calibration-browser-fixture.mjs';

const require = createRequire(import.meta.url);
const {chromium, expect} = require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test('Z1 i Z6 · dodir, kalibracija i prijenos u školskoj predaji', {timeout: 200000}, async t => {
  const f = await schoolFixture(t);
  const teacher = await f.make('field.teacher', 'teacher');
  const pupils = [await f.make('field.mobile'), await f.make('field.desktop')];
  async function teacherCall(action, data, status = 200) {
    const r = await teacher.client.call(action, data);
    assert.equal(r.status, status, r.text);
    return r.json;
  }
  const {class: group} = await teacherCall('create-class', {name:'4.f · dodir i vlaga tla', schoolYear:'2028/2029'}, 201);
  const csv = ['username;displayName', ...pupils.map(({user}) => user.username + ';' + user.displayName)].join('\n');
  const roster = {classId:group.id, csv};
  const {previewToken} = await teacherCall('preview-students', roster);
  await teacherCall('import-students', {...roster, previewToken, linkExisting:true});

  const browser = await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());
  const sessions=new Map();
  async function enter(user, width) {
    const page = await browser.newPage({viewport:{width, height:844},storageState:sessions.get(user.id)});
    if(sessions.has(user.id))return page;
    const api = f.origin + '/api/index.php?action=';
    const session = await (await page.request.get(api + 'session')).json();
    const res = await page.request.post(api + 'login', {
      headers:{'X-CSRF-Token':session.csrfToken, Origin:f.origin},
      data:{username:user.username, password:f.password}
    });
    assert.equal(res.status(), 200, await res.text());
    sessions.set(user.id,await page.context().storageState());
    return page;
  }
  const review = await enter(teacher.user, 1280);
  for (const path of ['iot2','us2']) for(const unit of ['Z1.1','Z1.2','Z1.3','Z1.4','Z6.1','Z6.2','Z6.3','Z6.4']) {
    const {task} = await teacherCall('publish-task', {taskKey:path+'/'+unit}, 201);
    const {assignment} = await teacherCall('create-assignment', {taskVersionId:task.id,classId:group.id,target:'postaja4'},201);
    {
      const i=path==='iot2'?0:1,pupil=['Z1.3','Z1.4'].includes(unit)?pupils[0]:pupils[i];
      const p = await enter(pupil.user, i === 0 ? 390 : 1280);
      const btn = name => p.getByRole('button',{name,exact:true});
      await p.goto(f.origin + '/?putanja='+path+'&vjezba='+unit+'&schoolAssignment='+assignment.id);
      if (unit === 'Z1.4') {
        await expect(p.getByLabel('Predviđanje za K1 (x, y)', {exact:true})).toHaveValue('');
        const word = await calibrateScreen(p, path, async () => {
          await p.reload();
          await expect(btn('Zamijeni pokus A')).toBeVisible();
          await p.context().setOffline(true);
        });
        await p.context().setOffline(false);
        await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({
          name: 'Z1.4.docx', mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          buffer: word
        });
        await btn('Predaj i zaključaj reviziju').click();
        await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
        await expect(p.getByLabel('Smjer osi x')).toBeDisabled();
        const run = spawnSync(process.execPath, [join(f.pkg, 'tools/grade-once.mjs')], {cwd:f.pkg, env:f.env, encoding:'utf8'});
        assert.equal(run.status, 0, run.stderr);
        const state = (await pupil.client.call('begin-attempt', {assignmentId: assignment.id})).json;
        assert.equal(state.snapshot.project.work.path, path);
        assert.equal(state.attempt.status, 'locked');
        assert.equal(state.snapshot.grading.points, 10, JSON.stringify(state.snapshot.grading));
        const uploaded = await teacher.client.download('submission-word&id=' + state.attempt.id + '&revision=' + state.attempt.revision);
        assert.equal(uploaded.status, 200);
        assert.deepEqual(uploaded.bytes, word);
        await p.context().close();
        continue;
      }
      if(unit==='Z1.3'){
        await p.getByLabel('Predviđanje za prvi dodir u A').selectOption('izostaje');
        await btn('Iscrtaj simbol i izvedi tri dodira').click();
        await btn('Zabilježi pokus A').click();
        await expect(p.getByText('Spremljeno na uređaju',{exact:true})).toBeVisible();
        await p.reload();
        await expect(btn('Zamijeni pokus A')).toBeVisible();
        await p.context().setOffline(true);
        await p.getByLabel('Vod TOUCH.CS').selectOption('6');
        await btn('Ispitaj mjesto 1').click();
        await btn('Iscrtaj simbol i izvedi tri dodira').click();
        const table=p.getByRole('table',{name:'Sonda zajedničke sabirnice'});
        const rawPair=await table.locator('tbody tr').nth(1).locator('td').last().innerText();
        await p.getByLabel('Prvi primljeni par u B').fill(rawPair);
        await p.getByLabel('Prva razlika između').fill('2000');
        await btn('Zabilježi pokus B').click();
        const download=p.waitForEvent('download');
        await btn('Preuzmi Word zapisnik').click();
        const word=await readFile(await (await download).path());
        const xml=strFromU8(unzipSync(word)['word/document.xml']);
        assert(xml.includes('GPIO4 → TOUCH.CS') && xml.includes('GPIO6 → TOUCH.CS') && xml.includes(rawPair));
        await p.context().setOffline(false);
        await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({name:'Z1.3.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word});
        await btn('Predaj i zaključaj reviziju').click();
        await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
        const run=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
        assert.equal(run.status,0,run.stderr);
        const state=(await pupil.client.call('begin-attempt',{assignmentId:assignment.id})).json;
        assert.equal(state.snapshot.grading.points,10,JSON.stringify(state.snapshot.grading));
        assert.equal(state.snapshot.project.work.path,path);
        assert.equal(state.attempt.status,'locked');
        await p.context().close();
        continue;
      }
      const prediction='Predviđam stanje izlaza pri promjeni ulaza.';
      await p.getByLabel('Moje predviđanje prije pokusa A').fill(prediction);
      const touch=unit.startsWith('Z1'), input=p.getByLabel(touch?'Dodir X · 0–319':'Senzor tla · ADC',{exact:true});
      if(unit==='Z1.2')await p.getByRole('slider').fill('275');
      await btn('Pokreni zadani niz').click();
      await btn('Zabilježi pokus A').click();
      if(unit==='Z1.1'){
        await input.fill('160');await p.getByLabel('Dodir Y · 0–239').fill('115');await btn('Izvedi korak').click();
      }else if(unit==='Z1.2'){
        const code=p.getByLabel('Upravljački program',{exact:true});
        await code.fill((await code.inputValue()).replace('u.x <= 250','u.x <= 275'));
        await btn('Ponovi dodire iz A').click();
      }else if(unit==='Z6.1'){
        await input.fill('1500');await btn('Izvedi korak').click();
      }else if(unit==='Z6.2'){
        await p.getByLabel('Prag alarma · %').fill('35');
        await btn('Ponovi A s odabranim pragom').click();
      }else await btn(unit==='Z6.3'?'Ponovi A s prekidom nakon prvog uzorka':'Ponovi A s povratkom veze na zadnjem uzorku').click();
      await btn('Zabilježi pokus B').click();
      await btn('Započni novi trag').click();
      if(touch){
        const screen=btn('Dodirni zaslon ILI9341');
        await screen.focus();await screen.press('Enter');
        await expect(p.getByRole('table',{name:'Mjerenje u trenutačnom pokusu'})).toContainText('160, 120');
        await btn('Započni novi trag').click();
      }
      await p.getByLabel('Opažanja i zaključak').fill('Usporedio sam ulaze i opaženi izlaz.');
      await expect(p.getByText('Spremljeno na uređaju', {exact:true})).toBeVisible();
      await p.reload();
      for(const slot of ['A','B']){
        await p.getByText('Spremljeni pokus '+slot+' · '+(touch?'dodiri i relej':'vlaga, alarm i prijenos'),{exact:true}).click();
        const table=p.getByRole('table',{name:(touch?'Dodiri':'Mjerenja')+' u pokusu '+slot});
        const expected={'Z1.1':[3,4],'Z1.2':[2,2],'Z6.1':[3,4],'Z6.2':[5,5],'Z6.3':[5,5],'Z6.4':[5,5]}[unit];
        await expect(table.locator('tbody tr')).toHaveCount(expected[slot==='A'?0:1]);
        if(unit==='Z1.2')await expect(table.locator('tbody tr').first().locator('td').nth(2)).toHaveText(slot==='A'?'ne':'da');
        if(unit==='Z6.4')await expect(table.locator('tbody tr').last()).toContainText(slot==='A'?'T-1000':'T-5000');
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const pending = p.waitForEvent('download');
      await btn('Preuzmi Word zapisnik').click();
      const word = await readFile(await (await pending).path());
      const files = unzipSync(word), xml = strFromU8(files['word/document.xml']);
      assert.match(xml,/Predviđanje prije pokusa/);
      assert.ok(xml.includes(prediction));
      if(unit==='Z1.2'){
        assert.ok(files['word/media/slika-1.png'].length>1000);
        assert.match(xml,/x od 70 do 275/);
      }
      const tables = xml.match(/<w:tbl>.*?<\/w:tbl>/gs);
      assert.equal(tables.length,2);
      assert.ok(tables.every(t=>t.includes(touch?'Stanje releja':'Posljednji uzorak u pregledniku')));
      await p.getByRole('navigation', {name:'Dijelovi dvosata'}).getByRole('button',{name:'Predaja'}).click();
      await expect(p.getByRole('heading', {name:'Školska dodjela', exact:true})).toBeFocused();
      await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({
        name:unit+'.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word
      });
      await btn('Predaj i zaključaj reviziju').click();
      await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
      await expect(input).toBeDisabled();
      const run = spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
      assert.equal(run.status,0,run.stderr);
      assert.equal(JSON.parse(run.stdout).status,'evaluated');
      await review.goto(f.origin+'/?schoolReview='+group.id+'&schoolExercise='+assignment.id);
      const row = review.getByRole('row').filter({hasText:pupil.user.username});
      await row.getByRole('button',{name:'Pregledaj snimku'}).click();
      const detail = review.locator('.school-work-detail');
      await expect(detail).toContainText('Zaključana predaja #');
      await expect(detail).toContainText(/10\s*\/\s*10/);
      await expect(detail).toContainText(prediction);
      await expect(detail.getByRole('table',{name:(touch?'Dodiri':'Mjerenja')+' u pokusu B'})).toBeVisible();
      const attempt = (await teacherCall('class-work&assignmentId='+assignment.id)).rows.find(r=>r.student.id===pupil.user.id).attempt;
      const uploaded = await teacher.client.download('submission-word&id='+attempt.id+'&revision='+attempt.revision);
      assert.equal(uploaded.status,200);
      assert.deepEqual(uploaded.bytes,word);
      await p.context().close();
    }
  }
});
