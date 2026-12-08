// Run after npm run build:school and npm ci --prefix prototypes/avr-offline/ci.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const require = createRequire(import.meta.url);
const {chromium, webkit} = require('../prototypes/avr-offline/ci/node_modules/playwright');
const {expect} = require('../prototypes/avr-offline/ci/node_modules/playwright/test');
const button = (page, name) => page.getByRole('button', {name, exact:true});

async function openView(page, trigger) {
  const pending = page.waitForEvent('popup');
  await trigger.click();
  const view = await pending;
  await view.getByRole('main').waitFor();
  return view;
}

test('separate lesson and network views use the same open exercise', {timeout:180000}, async t => {
  const server = spawn(process.execPath, ['start-local.mjs'], {env:{...process.env, LAB_LOCAL_PORT:'0'}});
  t.after(() => server.kill());
  const [startup] = await once(server.stdout, 'data');
  const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
  const engine = process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE});
  t.after(() => browser.close());
  const context = await browser.newContext({viewport:{width:1366,height:768}});
  const page = await context.newPage();
  const errors = [];
  context.on('weberror', error => errors.push(error.error().message));
  await page.goto(url);
  await page.getByRole('button', {name:/Nastavne putanje/}).waitFor();
  await page.keyboard.press('Escape');

  async function load(starter) {
    await page.locator('input[accept=".zip,.json"]').setInputFiles(resolve('.build/school-catalog', starter+'.json'));
  }
  async function openNetwork(starter, title) {
    await load(starter);
    const workspace = page.locator('#http-workspace');
    await expect(workspace).toHaveAttribute('aria-label', title);
    await page.locator('button.http-toggle').click();
    return workspace;
  }

  await t.test('URS follows saved P1, survives refresh, and respects a blocked popup', async () => {
    await load('urs-lv-LV16-micropython');
    const trigger = button(page, 'Otvori URS upute u novoj kartici');
    const view = await openView(page, trigger);
    const tasks = view.locator('.urs-lab-task');
    assert.deepEqual(await tasks.evaluateAll(sections => sections.map(s=>s.querySelectorAll('ol li').length)), [3,3,4]);
    await trigger.click();
    assert.equal(context.pages().length, 2);
    await button(page, 'Spremi trenutačni program za P1').first().click();
    await expect(tasks.first()).toContainText('Program spremljen');
    await view.reload();
    await expect(tasks.first()).toContainText('Program spremljen');
    await Promise.all([
      view.waitForEvent('close', {timeout: 5000}),
      button(view, 'Zatvori karticu').click().catch(error => {
        // The popup can close before Playwright acknowledges the click.
        if (!error.message.startsWith('locator.click: Target page, context or browser has been closed')) throw error;
      }),
    ]);
    await expect(trigger).toBeFocused();
    const nativeOpen = await page.evaluateHandle(() => window.open);
    await page.evaluate(() => { window.open = () => null; });
    await trigger.click();
    await expect(page.getByText(/Preglednik je blokirao novu karticu/)).toBeVisible();
    await expect(page.locator('.urs-lab-task')).toHaveCount(3);
    await page.evaluate(open => { window.open = open; }, nativeOpen);
    await nativeOpen.dispose();
  });

  await t.test('HTTP commands and three samples from the second tab earn 10/10 in the first', async () => {
    const workspace = await openNetwork('iot-V2_1-micropython','Mreža V2.1');
    const view = await openView(page, button(workspace,'Otvori simulirani preglednik u novoj kartici'));
    await button(view,'Pokreni pločicu').click();
    await button(view,'Otvori adresu').click();
    const step = button(view,'Sljedeća razmjena');
    for (let n=1;n<=3;n++) {
      await step.click();
      await button(view,'Označi isti uzorak').click();
      await expect(workspace).toContainText(n+' / 3');
    }
    await button(workspace,'Promet').click();
    for (const action of ['OPEN','CLOSE','AUTO']) {
      await button(view,action).click();
      await step.click();
      await step.click();
    }
    await expect(view.locator('.http-tickets li')).toHaveCount(3);
    await expect(view.locator('.http-tickets')).toContainText('ACK #3');
    await button(workspace,'Spremi pokus').click();
    await expect(workspace).toContainText('Pokus je spremljen');
    await button(workspace,'Upute i bodovi').click();
    await page.getByLabel(/Što dokazuje da je pločica obradila naredbu/).selectOption('3');
    await button(page,'Probno provjeri spremljene pokuse').click();
    await expect(page.locator('.collection-check')).toContainText('10 / 10 bodova', {timeout:55000});
    await load('urs-lv-LV02-nano');
    await expect.poll(() => view.isClosed()).toBe(true);
  });

  for (const [starter,title,launcher,visit] of [
    ['iot-V2_4-micropython','Mreža V2.4','Otvori MQTT nadzornu stranicu u novoj kartici','Otvori adresu'],
    ['iot-V4_4-micropython','Školska postaja V4.4','Otvori nadzornu stranicu postaje u novoj kartici','Otvori'],
  ]) {
    await t.test(title+' shares the command and clock; the main workspace works after closing', async () => {
      const workspace = await openNetwork(starter,title);
      const view = await openView(page, button(workspace,launcher));
      await button(view,'Pokreni pločicu').click();
      for (let sample=0;sample<3;sample++) await button(view,'Pomakni sat').click();
      await button(view,visit).click();
      await button(view,'OPEN').click();
      await button(workspace,'Pomakni sat').click();
      await expect(view.locator('.http-tickets')).toContainText('OPEN');
      await expect(workspace.locator('.http-tickets')).toHaveText(await view.locator('.http-tickets').innerText(), {useInnerText:true});
      await view.close();
      await button(workspace,'Pomakni sat').click();
    });
  }
  await t.test('a narrow screen can read the guide and download its Word file offline', async () => {
    await page.setViewportSize({width:390,height:844});
    await load('urs-lv-LV02-nano');
    const guide = button(page, 'Otvori URS upute u novoj kartici');
    await expect(guide).toBeVisible();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, {timeout:60000});
    const stopped = once(server,'exit');
    server.kill();
    await stopped;
    await assert.rejects(fetch(url));
    const view = await openView(page,guide);
    await view.setViewportSize({width:360,height:800});
    assert(await view.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));
    const pending = view.waitForEvent('download');
    await view.getByRole('link',{name:/Učenički Word/}).click();
    const download = await pending;
    assert.match(download.suggestedFilename(), /LV02.*_v10\.docx$/);
    assert.equal((await readFile(await download.path())).subarray(0,2).toString(),'PK');
    await view.close();
  });
  assert.deepEqual(errors,[]);
});
