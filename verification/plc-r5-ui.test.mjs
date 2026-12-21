import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const require=createRequire(import.meta.url);
const { chromium }=require('../prototypes/avr-offline/ci/node_modules/playwright');
const { expect }=require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test('legacy R5 link runs only R4; old R5 JSON is export-only, including offline', {timeout:150000},async t=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const [startup]=await once(server.stdout,'data');
  const url=/http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();
  const address=url+'?plc=PLC01&r5Preview=1';
  await page.goto(address);
  await expect(page.locator('.plc-app')).toBeVisible();
  await expect(page.locator('.plc-r5-preview')).toHaveCount(0);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:90000});

  const saved='{"format":"labos-plc-panel","model":"PLC-700-R5","exercise":"PLC01","note":"isti bajtovi"}';
  await page.evaluate(raw=>localStorage.setItem('labos-plc-r5-preview:'+location.pathname+'/PLC01',raw),saved);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Arhiva prethodnog rada'})).toBeVisible();
  await expect(page.locator('.plc-r5-preview')).toHaveCount(0);
  const downloading=page.waitForEvent('download');
  await page.getByRole('button',{name:'Preuzmi prethodni JSON'}).click();
  assert.equal(await readFile(await (await downloading).path(),'utf8'),saved);
  await page.getByRole('link',{name:'Otvori redovnu vježbu R4'}).click();
  await expect(page.locator('.plc-app')).toBeVisible();
  await expect(page.locator('.plc-r5-preview')).toHaveCount(0);

  const stopped=once(server,'exit');server.kill();await stopped;
  await assert.rejects(fetch(url));
  await page.goto(address);
  await expect(page.getByRole('heading',{name:'Arhiva prethodnog rada'})).toBeVisible();
  await expect(page.locator('.plc-r5-preview')).toHaveCount(0);
  await page.getByRole('link',{name:'Otvori redovnu vježbu R4'}).click();
  await expect(page.locator('.plc-app')).toBeVisible();
});
