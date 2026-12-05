import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

import { strFromU8, unzipSync } from 'fflate';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require('../prototypes/avr-offline/ci/node_modules/playwright');
const { expect } = require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test(
  'the pupil can open the pilot alongside a saved exercise and use both records offline on a narrow screen',
  { timeout: 120000 },
  async (t) => {
    const server = spawn(process.execPath, ['start-local.mjs'], {
      env: { ...process.env, LAB_LOCAL_PORT: '0' },
    });
    t.after(() => server.kill());
    const [startup] = await once(server.stdout, 'data');
    const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
    const engine = process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
    const browser = await engine.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE });
    t.after(() => browser.close());
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    await page.goto(url);
    await page
      .getByRole('button', { name: /Nastavne putanje/ })
      .first()
      .click();
    await page
      .getByRole('button', { name: /PLC panel/ })
      .first()
      .click();
    await page.getByRole('combobox', { name: 'Vježba', exact: true }).selectOption('PLC02');
    await page.getByRole('button', { name: 'Priključnica L13 · X1.13', exact: true }).click();
    await page.getByRole('button', { name: 'Priključnica START-A · X4.1', exact: true }).click();
    await expect(page.getByText('Spremljen na uređaju', { exact: true })).toBeVisible();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 90000 });
    const opened = context.waitForEvent('page');
    await page.getByRole('link', { name: /Usporedni pokusi i zapisnik/ }).click();
    const pilot = await opened;
    await expect(pilot.getByRole('heading', { name: 'Usporedni pokusi za postaju P01' })).toBeVisible();
    const choose = pilot.getByRole('combobox', { name: 'Pokus za usporedbu', exact: true });
    for (const [id, n] of [
      ['PLC02', 11],
      ['PLC04', 12],
      ['PLC05', 12],
      ['PLC10', 14],
    ]) {
      await choose.selectOption(id);
      await expect(pilot.getByRole('status')).toContainText('svih ' + n + ' koraka');
      await expect(pilot.locator('.plc-pilot-sequence tbody tr')).toHaveCount(n);
      if (id === 'PLC05') {
        await pilot.getByText('Ogledni spoj i LAD dijagram', { exact: true }).click();
        const drawing = pilot.getByRole('img', { name: 'Ljestvičasti dijagram' });
        await expect(drawing.getByText('I2', { exact: true })).toBeVisible();
        await expect(drawing.getByText('R', { exact: true })).toBeVisible();
        await expect(drawing.getByText('≥ 3', { exact: true })).toBeVisible();
      }
      assert.equal(
        await pilot.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true,
        id,
      );
    }
    await pilot.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60000 });
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
    await assert.rejects(fetch(url));
    await pilot.reload();
    await expect(choose).toHaveValue('PLC10');
    for (const lang of ['LAD', 'FBD']) {
      await pilot
        .getByRole('combobox', { name: 'Jezik dijagrama i zapisnika', exact: true })
        .selectOption(lang);
      await pilot.getByText('Ogledni spoj i ' + lang + ' dijagram', { exact: true }).click();
      await expect(
        pilot.getByRole('img', {
          name: lang === 'LAD' ? 'Ljestvičasti dijagram' : 'Funkcijski blokovi i veze',
        }),
      ).toBeVisible();
      await pilot.getByText('Ogledni spoj i ' + lang + ' dijagram', { exact: true }).click();
      await pilot.getByText('Izrada u LOGO!Soft Comfortu · ' + lang, { exact: true }).click();
      await expect(pilot.getByText(/M11 je memorija zvučnog zahtjeva/)).toBeVisible();
      await expect(pilot.getByText(/U LOGO!Soft Comfortu 8.4 otvori novi/)).toContainText(
        lang === 'LAD' ? '.lld' : '.lsc',
      );
      await pilot.getByText('Izrada u LOGO!Soft Comfortu · ' + lang, { exact: true }).click();
      const pending = pilot.waitForEvent('download');

      await pilot.getByRole('link', { name: 'Preuzmi Word za ' + lang }).click();
      const saved = await pending,
        name = 'Zapisnik_PLC_R4_' + lang + '.docx';
      assert.equal(saved.suggestedFilename(), name);
      assert.deepEqual(await readFile(await saved.path()), await readFile('public/pokusi/plc-r4/' + name));
    }
    await pilot.close();
    await page.reload();
    await expect(page.getByText('Spojeni vodovi (1)', { exact: true })).toBeVisible();
  },
);

test('panel presses, short taps and the three TDE views drive the same running PLC', { timeout: 100000 }, async (t) => {
  const server = spawn(process.execPath, ['start-local.mjs'], { env: { ...process.env, LAB_LOCAL_PORT: '0' } });
  t.after(() => server.kill());
  const [startup] = await once(server.stdout, 'data');
  const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
  const engine = process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const draft = await context.newPage();
  await draft.goto(url + '?plc=PLC01');
  await expect(draft.getByRole('button', { name: 'Pokreni', exact: true })).toBeDisabled();
  await draft.getByRole('button', { name: 'Na panelu · S0', exact: true }).tap();
  await expect(draft.getByRole('img', { name: 'Prazan PLC zaslon' })).toBeVisible();
  await expect(draft.locator('.plc-tde-mini')).toHaveAccessibleName('Prazan tekstni zaslon');
  const opened = context.waitForEvent('page');
  await draft.getByRole('link', { name: /Pokreni ogledni pokus/ }).click();
  const page = await opened;
  const front = (key) => page.getByRole('button', { name: 'Na panelu · ' + key, exact: true });
  const lamp = page.locator('[data-signal="H1"]');
  const signal = (on) => expect(lamp).toHaveAttribute('data-on', String(on));
  const change = (id) => page.getByRole('combobox', { name: 'Vježba', exact: true }).selectOption(id);
  async function down(key) {
    await key.scrollIntoViewIfNeeded();
    const b = await key.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
  }
  await expect(page.getByRole('button', { name: 'Pauziraj' })).toBeEnabled();
  await expect(page.getByRole('img', { name: 'PLC zaslon · RUN' })).toBeVisible();
  await expect(page.locator('.plc-tde-mini')).toHaveAccessibleName('Prazan tekstni zaslon');
  await down(front('START'));
  await expect(front('START')).toHaveAttribute('aria-pressed', 'true');
  await signal(true);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(front('START')).toHaveAttribute('aria-pressed', 'false');
  await signal(false);
  await front('START').focus();
  await page.keyboard.down('Space');
  await signal(true);
  await page.keyboard.up('Space');
  await signal(false);
  await page.getByRole('button', { name: 'Pauziraj' }).click();
  await expect(page.getByRole('img', { name: 'Prazan PLC zaslon' })).toBeVisible();
  await page.getByRole('button', { name: 'Zadrži START', exact: true }).click();
  await page.getByRole('button', { name: 'Jedan ciklus' }).click();
  await signal(true);
  await page.getByRole('button', { name: 'Zadrži START', exact: true }).click();
  await page.getByRole('button', { name: 'Jedan ciklus' }).click();
  await signal(false);
  await change('PLC02');
  await page.getByRole('button', { name: 'FBD', exact: true }).click();
  await front('START').tap();
  await expect(front('START')).toHaveAttribute('aria-pressed', 'false');
  await signal(true);
  await front('STOP').tap();
  await signal(false);
  await change('PLC05');
  const count = page.locator('.plc-tde small');
  await page.getByRole('button', { name: 'Povećaj zaslon LOGO! TDE' }).tap();
  await expect(page.locator('.plc-tde-lcd')).toBeVisible();
  await down(front('S1'));
  await expect(count).toContainText('brojilo 1');
  await page.mouse.up();
  await front('S1').tap();
  await front('S1').tap();
  await expect(count).toContainText('brojilo 3');
  await signal(true);
  await front('S2').tap();
  await expect(count).toContainText('brojilo 0');
  await change('PLC09');
  const mini = page.locator('.plc-tde-mini');
  const lcd = page.locator('.plc-tde-lcd');
  await expect(mini).toHaveAccessibleName(/Spremno · komada 0/);
  await expect(lcd).toHaveAccessibleName(/Spremno · komada 0/);
  assert.equal(await lcd.locator('text').count(), 6);
  assert.equal(await mini.evaluate((svg) => {
    const x = svg.x.baseVal.value, y = svg.y.baseVal.value;
    return x >= 334 && y >= 84 && x + svg.width.baseVal.value <= 443 && y + svg.height.baseVal.value <= 124;
  }), true);
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Otvori TDE u novoj kartici' }).click();
  const detached = await popup;
  await expect(detached.locator('.plc-tde-lcd')).toHaveAccessibleName(/Spremno · komada 0/);
  await front('S0').tap();
  await expect(page.getByRole('img',{name:'PLC zaslon bez napajanja'})).toBeVisible();
  for (const screen of [mini, lcd, detached.locator('.plc-tde-lcd')]) {
    await expect(screen).toHaveAccessibleName('Tekstni zaslon bez napajanja');
    await expect(screen.locator('text')).toHaveCount(0);
  }
  await front('S0').tap();
  await expect(page.getByRole('img',{name:'PLC zaslon bez napajanja'})).toHaveCount(0);
  await expect(detached.locator('.plc-tde-lcd')).toHaveAccessibleName(/Spremno · komada 0/);
  const f1 = detached.getByRole('button', { name: 'F1', exact: true });
  await f1.focus();
  await detached.keyboard.down('Space');
  await expect(front('F1')).toHaveAttribute('aria-pressed', 'true');
  await signal(true);
  for (const screen of [mini, lcd, detached.locator('.plc-tde-lcd')]) {
    await expect(screen).toHaveAccessibleName(/Rad · komada 0/);
  }
  await detached.close();
  await expect(front('F1')).toHaveAttribute('aria-pressed', 'false');
  await front('B1').tap();
  await expect(mini).toHaveAccessibleName(/Rad · komada 1/);
  await expect(front('B1')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'F2', exact: true }).tap();
  await signal(false);
  await expect(mini).toHaveAccessibleName(/Spremno · komada 0/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.close();
  await draft.reload();
  await expect(draft.getByText('Spojeni vodovi (0)', { exact: true })).toBeVisible();
  await expect(draft.getByRole('button', { name: 'Pokreni', exact: true })).toBeDisabled();
});


test('each mobile lesson and its Word report use the same 90-minute work plan', { timeout: 120000 }, async (t) => {
  const server = spawn(process.execPath, ['start-local.mjs'], { env: { ...process.env, LAB_LOCAL_PORT: '0' } });
  t.after(() => server.kill());
  const [startup] = await once(server.stdout, 'data');
  const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
  const engine = process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(url + '?plc=PLC01');
  const counts = [4, 4, 3, 3, 3, 3, 2, 2, 2, 1];
  for (const [index, size] of counts.entries()) {
    const number = index + 1;
    await page.getByRole('combobox', { name: 'Vježba', exact: true }).selectOption('PLC' + String(number).padStart(2, '0'));
    await expect(page.getByText('Vježba ' + number + ' · 90 min (2 × 45 min)', { exact: true })).toBeVisible();
    const plan = page.locator('.plc-work-plan');
    if (!(await plan.evaluate((element) => element.open))) await plan.locator('summary').click();
    const headings = await plan.getByRole('heading').allTextContents();
    assert.equal(headings.length, size);
    assert.equal(headings.reduce((sum, heading) => sum + Number(/(\d+) min$/.exec(heading)[1]), 0), 90);
    assert.ok(headings.every((heading, k) => heading.startsWith((size === 1 ? '10' : number + '.' + (k + 1)) + ' · ')));
    assert.ok(await plan.evaluate((element) => element.getBoundingClientRect().right <= innerWidth));
    if ([1, 6, 10].includes(number)) {
      await page.getByRole('button', { name: 'Trag i provjera', exact: true }).click();
      const pending = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Preuzmi Word' }).click();
      const document = strFromU8(unzipSync(await readFile(await (await pending).path()))['word/document.xml']);
      assert.ok(document.includes('90 min (2 × 45 min)'));
      for (const heading of headings) assert.ok(document.includes(heading.replace(/ (\d+ min)$/, ' · $1')), heading);
    }
  }
});
