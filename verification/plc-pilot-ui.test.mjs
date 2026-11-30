import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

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
