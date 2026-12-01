import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { compileProject } from '../scripts/avr-compile.mjs';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
const require = createRequire(import.meta.url);
const { chromium, expect } = require('../prototypes/avr-offline/ci/node_modules/playwright/test');
test(
  'Pupil finds an optional worksheet, edits the real project, exports observations and reopens offline',
  { timeout: 100000 },
  async (t) => {
    const server = spawn(process.execPath, ['start-local.mjs'], {
      env: { ...process.env, LAB_LOCAL_PORT: '0' },
    });
    t.after(() => server.kill());
    const [address] = await once(server.stdout, 'data'),
      root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
    const browser = await chromium.launch({
      executablePath: process.env.LAB_BROWSER_EXECUTABLE || undefined,
    });
    t.after(() => browser.close());
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const page = await ctx.newPage(),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    async function open(key) {
      await page.goto(root);
      await page
        .getByRole('button', { name: /^Zbirka/ })
        .first()
        .click();
      await page.getByLabel('Pretraži projekte').fill(key);
      await page.getByRole('button', { name: 'Otvori projekt', exact: true }).click();
    }
    await open('OP-17');
    await page.getByRole('button', {name:'Uredi program pokusa'}).click();
    const editor = page.locator('.cm-content:visible');
    await editor.click();
    await editor.press('ControlOrMeta+a');
    await page.keyboard.insertText(await readFile('verification/fixtures/frame-worksheet.py', 'utf8'));
    await page.getByRole('button', {name:'Pokreni', exact:true}).click();
    await page.getByRole('button', {name:'Upute',exact:true}).filter({visible:true}).first().click();
    await expect(page.getByText('Samoprovjera: 10/10 bodova.')).toBeVisible();
    const notes = page.getByLabel('Moj zapis pokusa i zaključak');
    await notes.fill('Piksel na (12, 12) promijenio se nakon pomaka.');
    const action = page.getByRole('button', { name: 'Preuzmi radni list OP-17 za Word' });
    const download = page.waitForEvent('download');
    await action.click();
    const file = await download;
    const entries = unzipSync(await readFile(await file.path()));
    const xml = strFromU8(entries['word/document.xml']);
    for (const id of [1,2]) {
      assert.deepEqual([...entries['word/media/slika-'+id+'.png'].slice(0,8)], [137,80,78,71,13,10,26,10]);
      assert(xml.includes('r:embed="img'+id+'"'));
    }
    assert.notDeepEqual(entries['word/media/slika-1.png'], entries['word/media/slika-2.png']);
    assert(xml.includes('Piksel na (12, 12)'));
    assert(xml.includes('framebuf'));
    assert(xml.includes('75–90 min'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await open('OP-17');
    await expect(notes).toHaveValue(/nakon pomaka/);
    await open('OP-16');
    await page.getByRole('button', {name:'Uredi program pokusa'}).click();
    await editor.click();
    await editor.press('ControlOrMeta+a');
    await page.keyboard.insertText(await readFile('verification/fixtures/echo-worksheet.py', 'utf8'));
    await page.getByRole('button', {name:'Pokreni', exact:true}).click();
    await page.getByRole('button', {name:'Upute',exact:true}).filter({visible:true}).first().click();
    await expect(page.getByText('Samoprovjera: 10/10 bodova.')).toBeVisible();
    await expect(page.getByRole('row', {name:'prekid Čitanje s 0x38 Odbijeno'})).toBeVisible();
    await notes.fill('Poslije povrata napajanja pročitao sam istu poruku.');
    const traceDownload = page.waitForEvent('download');
    await page.getByRole('button',{name:'Preuzmi radni list OP-16 za Word'}).click();
    const trace = unzipSync(await readFile(await (await traceDownload).path()));
    const text = strFromU8(trace['word/document.xml']);
    for (const line of ['početak · Upis na 0x38 · 10 20','prekid · Čitanje s 0x38 · Odbijeno',
      'oporavak · Čitanje s 0x38 · 33 44 55','Poslije povrata napajanja pročitao sam istu poruku.']) assert(text.includes(line),line);
    await open('OP-15');
    await page.getByRole('button',{name:'Uredi program pokusa'}).click();
    await editor.click();
    await editor.press('ControlOrMeta+a');
    await page.keyboard.insertText(await readFile('verification/fixtures/loop-worksheet.py','utf8'));
    await page.getByRole('button',{name:'Upute',exact:true}).filter({visible:true}).first().click();
    await page.getByRole('button',{name:'Pokreni pokus A'}).click();
    await expect(page.getByText('400 ms · RADIM',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Pokreni pokus B'}).click();
    const stopLoop = page.getByRole('button',{name:'Zaustavi pokus'});
    await expect(page.getByText('B · Program se izvodi.',{exact:true})).toBeVisible();
    await expect(stopLoop).toBeEnabled();
    await stopLoop.click();
    await expect(page.getByText('B · Ručno zaustavljen',{exact:true})).toBeVisible();
    await page.getByLabel('Program C · oporavak.py').fill('print("NOVI POKUS")');
    await page.getByRole('button',{name:'Pokreni pokus C'}).click();
    await expect(page.getByText('C · Završen',{exact:true})).toBeVisible();
    await page.getByLabel('Kako tipka Zaustavi prekida pokus B?').selectOption('worker');
    await expect(page.getByText('Samoprovjera: 10/10 bodova.')).toBeVisible();
    const loopDownload = page.waitForEvent('download');
    await page.getByRole('button',{name:'Preuzmi radni list OP-15 za Word'}).click();
    const loopZip = unzipSync(await readFile(await (await loopDownload).path()));
    const doc = strFromU8(loopZip['word/document.xml']);
    for (const line of ['400 ms · RADIM','B · Ručno zaustavljen','0 ms · NOVI POKUS','Povrat upravljanja nakon zahtjeva']) assert(doc.includes(line),line);
    await open('OP-15');
    await expect(page.getByText('Samoprovjera: 10/10 bodova.')).toBeVisible();
    await page.getByLabel('Program C · oporavak.py').fill('print("drugo")');
    await expect(page.getByText('Samoprovjera: 7/10 bodova.')).toBeVisible();
    await open('OP-14');
    await page.getByRole('button',{name:'Uredi program pokusa'}).click();
    await page.getByRole('button',{name:'Pokreni',exact:true}).click();
    await page.getByRole('button',{name:'Upute',exact:true}).filter({visible:true}).first().click();
    await expect(page.getByText('Samoprovjera: 2/10 bodova.')).toBeVisible({timeout:20000});
    const oledDownload=page.waitForEvent('download');
    await page.getByRole('button',{name:'Preuzmi radni list OP-14 za Word'}).click();
    const oledZip=unzipSync(await readFile(await (await oledDownload).path()));
    const oledText=strFromU8(oledZip['word/document.xml']);
    for(const word of ['W 0x3C','ACK','0x40','2/2'])assert(oledText.includes(word),word);
    if(process.env.LAB_ARDUINO_CLI){
      await page.getByRole('button',{name:'Zaustavi',exact:true}).click();
      // Seed the same local build cache used after a successful school compilation.
      const artifacts=[];
      let source;
      for(const board of ['uno','nano']){
        const project=JSON.parse(await readFile('.build/school-catalog/OP-14-'+board+'.json','utf8'));
        source=project.files['main.ino'].replace('broj % 125','(broj % 2 == 0 ? 8 : 16)');
        project.files['main.ino']=source;
        artifacts.push(await compileProject(project));
      }
      await page.evaluate(rows=>localStorage.setItem('esp32-lab-avr-cache-v2',JSON.stringify(rows)),artifacts);
      await page.getByRole('button',{name:'Uredi program pokusa'}).click();
      await editor.click();
      await editor.press('ControlOrMeta+a');
      await page.keyboard.insertText(source);
      await page.getByRole('button',{name:'Upute',exact:true}).filter({visible:true}).first().click();
      await expect(page.getByText('Samoprovjera: 2/10 bodova.')).toHaveCount(0);
      await page.getByRole('button',{name:'Pokreni',exact:true}).click();
      await expect(page.getByText('Samoprovjera: 10/10 bodova.')).toBeVisible({timeout:30000});
      const resultDownload=page.waitForEvent('download');
      await page.getByRole('button',{name:'Preuzmi radni list OP-14 za Word'}).click();
      const completed=unzipSync(await readFile(await (await resultDownload).path()));
      assert(completed['word/media/slika-1.png'] && completed['word/media/slika-2.png']);
      assert.notDeepEqual(completed['word/media/slika-1.png'],completed['word/media/slika-2.png']);
    }
    await open('UV2');
    await expect(page.getByRole('button', { name: 'Preuzmi radni list UV2 za Word' })).toBeVisible();
    assert.deepEqual(errors, []);
  },
);
