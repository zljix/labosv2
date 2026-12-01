import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {unzipSync,strFromU8} from 'fflate';
import {completeOptional} from './optional-fixtures.ts';
const {chromium,expect}=createRequire(import.meta.url)('../prototypes/avr-offline/ci/node_modules/playwright/test');
const selected=process.env.LAB_OPTIONAL_CODES?.split(',')??Array.from({length:9},(_,i)=>'OP-0'+(i+1));
for(const code of selected)test(code+' student measurement sequence and Word',{timeout:85000},async t=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const root=/http:\/\/127\.0\.0\.1:\d+\//.exec(String((await once(server.stdout,'data'))[0]))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  await page.goto(root);await page.getByRole('button',{name:/^Zbirka/}).first().click();
  await page.getByRole('combobox',{name:/Pločica i jezik/}).selectOption('micropython');
  await page.getByLabel('Pretraži projekte').fill(code);
  await page.getByRole('button',{name:'Otvori projekt',exact:true}).click();
  if(['OP-01','OP-02','OP-03','OP-04'].includes(code)){
    const p=completeOptional(JSON.parse(await readFile('.build/school-catalog/'+code+'-micropython.json','utf8')),code);
    await page.getByRole('button',{name:'Uredi program pokusa'}).click();
    const editor=page.locator('.cm-content:visible');await editor.click();await editor.press('ControlOrMeta+a');await page.keyboard.insertText(p.files['main.py']);
    await page.getByRole('button',{name:'Upute',exact:true}).filter({visible:true}).first().click();
  }
  await page.getByRole('button',{name:'Pokreni mjerni slijed'}).click();
  await expect(page.getByText('Slijed dovršen · 10/10 bodova')).toBeVisible({timeout:38000}).catch(async e=>{console.log(code,(await page.locator('#lesson-instructions').innerText()).slice(-3200));throw e;});
  const waiting=page.waitForEvent('download');await page.getByRole('button',{name:'Preuzmi radni list '+code+' za Word'}).click();
  const doc=unzipSync(await readFile(await (await waiting).path()));
  const xml=strFromU8(doc['word/document.xml']);assert(xml.includes('Završen mjerni slijed')&&xml.includes('4/4'),code);
});
