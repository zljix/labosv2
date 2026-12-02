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

test('Z2.2 od predviđanja do nastavničkog pregleda u oba predmeta i na obje širine', {timeout: 200000}, async t => {
  const f = await schoolFixture(t);
  const teacher = await f.make('z22.teacher', 'teacher');
  const pupils = [await f.make('z22.mobile'), await f.make('z22.desktop')];
  async function teacherCall(action, data, status = 200) {
    const r = await teacher.client.call(action, data);
    assert.equal(r.status, status, r.text);
    return r.json;
  }
  const {class: group} = await teacherCall('create-class', {name:'4.f · Z2.2', schoolYear:'2028/2029'}, 201);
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
  for (const path of ['iot2','us2']) {
    const {task} = await teacherCall('publish-task', {taskKey:path+'/Z2.2'}, 201);
    const {assignment} = await teacherCall('create-assignment', {taskVersionId:task.id,classId:group.id,target:'postaja4'},201);
    for (const [i, pupil] of pupils.entries()) {
      const p = await enter(pupil.user, i === 0 ? 390 : 1280);
      const btn = name => p.getByRole('button',{name,exact:true});
      await p.goto(f.origin + '/?putanja='+path+'&vjezba=Z2.2&schoolAssignment='+assignment.id);
      const prediction = 'Očekujem prekid za prazno očitanje i točku za nulu.';
      await p.getByLabel('Moje predviđanje prije pokusa A').fill(prediction);
      await btn('Pokreni zadani niz').click();
      await btn('Zabilježi pokus A').click();
      await btn('Započni novi trag').click();
      const temp = p.getByLabel(/^Temperatura ·/);
      for (const v of [-41,-40,85,86]) {
        await temp.fill(String(v));
        await btn('Izvedi korak').click();
        await expect(btn('Izvedi korak')).toBeEnabled();
      }
      const table = p.getByRole('table',{name:'Odluke za svaki uzorak',exact:true});
      assert.deepEqual(await table.locator('tbody tr td:nth-child(3)').allTextContents(),
        ['Odbačen','Prihvaćen','Prihvaćen','Odbačen']);
      await temp.fill('0');
      await btn('Ponovi A sa zamjenom praznog očitanja').click();
      await btn('Zabilježi pokus B').click();
      await btn('Pokreni zadani niz').click(); // Live trace now differs from saved B.
      await p.getByLabel('Opažanja i zaključak').fill('Pri 2000 ms u B se vidi točka na 0 °C. Granice su −40 i 85 °C.');
      await expect(p.getByText('Spremljeno na uređaju', {exact:true})).toBeVisible();
      await p.reload();
      for (const [slot,value] of [['A','Nema očitanja'],['B','0']]) {
        const details = p.locator('details').filter({has:p.getByText('Spremljeni pokus '+slot+' · tablica i graf',{exact:true})});
        await details.locator('summary').click();
        assert.equal(await details.locator('tbody tr').nth(1).locator('td').nth(1).textContent(), value);
        await expect(details.getByRole('img')).toBeVisible();
      }
      const pending = p.waitForEvent('download');
      await btn('Preuzmi Word zapisnik').click();
      const word = await readFile(await (await pending).path());
      const files = unzipSync(word), xml = strFromU8(files['word/document.xml']);
      assert.match(xml,/Predviđanje prije pokusa/);
      assert.ok(xml.includes(prediction));
      const tables = xml.match(/<w:tbl>.*?<\/w:tbl>/gs);
      assert.equal(tables.length,2);
      assert.match(tables[0],/Nema očitanja/);
      assert.doesNotMatch(tables[1],/Nema očitanja/);
      assert.equal(Object.keys(files).filter(k=>k.endsWith('.png')).length,2);
      await p.getByRole('navigation', {name:'Dijelovi dvosata'}).getByRole('button',{name:'Predaja'}).click();
      await expect(p.getByRole('heading', {name:'Školska dodjela', exact:true})).toBeFocused();
      await p.getByLabel('Popunjeni Word zapisnik').setInputFiles({
        name:'Z2.2.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:word
      });
      await btn('Predaj i zaključaj reviziju').click();
      await expect(p.getByText(/^Zaključana predaja · revizija/)).toBeVisible();
      await expect(temp).toBeDisabled();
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
      await expect(detail).toContainText('Spremljeni pokus B · broj uzoraka 6 · prihvaćeno 5');
      const attempt = (await teacherCall('class-work&assignmentId='+assignment.id)).rows.find(r=>r.student.id===pupil.user.id).attempt;
      const uploaded = await teacher.client.download('submission-word&id='+attempt.id+'&revision='+attempt.revision);
      assert.equal(uploaded.status,200);
      assert.deepEqual(uploaded.bytes,word);
      await p.context().close();
    }
  }
});
