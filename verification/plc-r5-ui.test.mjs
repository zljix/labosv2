import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const require=createRequire(import.meta.url);
const { chromium }=require('../prototypes/avr-offline/ci/node_modules/playwright');
const { expect }=require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test('regular and retired preview URLs open R4 online and offline; old local R5 data can only be exported', {timeout:150000},async t=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const [startup]=await once(server.stdout,'data');
  const url=/http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();
  const address=url+'?plc=PLC01&r5Preview=1';
  async function expectR4(){
    await expect(page.locator('.plc-app')).toBeVisible();
    await expect(page.getByText('R4',{exact:true})).toBeVisible();
    await expect(page.locator('.plc-r5-preview')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Uvoz R5 / PLC700-program'})).toHaveCount(0);
  }
  await page.goto(url+'?plc=PLC01');
  await expectR4();
  await page.goto(address);
  await expectR4();
  await expect(page.getByRole('button',{name:'Preuzmi arhivski JSON'})).toHaveCount(0);

  const old=JSON.stringify({model:'PLC-700-R5',exercise:'PLC01',oldRecord:'User data must stay byte-for-byte unchanged.'},null,2);
  const oldKey='labos-plc-r5-preview://PLC01';
  await page.evaluate(([key,raw])=>localStorage.setItem(key,raw),[oldKey,old]);
  await page.reload();
  await expectR4();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Preuzmi arhivski JSON'}).click();
  assert.equal(await readFile(await (await download).path(),'utf8'),old);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),oldKey),old);

  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:90000});
  const stopped=once(server,'exit');server.kill();await stopped;
  await assert.rejects(fetch(url));
  await page.reload();
  await expectR4();
  await expect(page.getByRole('button',{name:'Preuzmi arhivski JSON'})).toBeVisible();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),oldKey),old);
});
