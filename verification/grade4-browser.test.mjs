import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require('../prototypes/avr-offline/ci/node_modules/playwright');
const { expect } = require('../prototypes/avr-offline/ci/node_modules/playwright/test');

test(
  'grade-four paths, device measurements, editable API, migration, independent work and offline reopening',
  { timeout: 180000 },
  async (t) => {
    const server = spawn(process.execPath, ['start-local.mjs'], {
      env: { ...process.env, LAB_LOCAL_PORT: '0' },
    });
    t.after(() => server.kill());
    const [address] = await once(server.stdout, 'data');
    const root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
    const browser = await (process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({
      executablePath: process.env.LAB_BROWSER_EXECUTABLE || undefined,
    });
    t.after(() => browser.close());
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const go = (search) => p.goto(root + search),
      button = (name) => p.getByRole('button', { name, exact: true });
    await go('');
    await p.getByRole('button',{name:/Nastavne putanje/}).first().click();
    await p.getByRole('button',{name:/Internet stvari 1/}).click();
    await p.getByRole('combobox',{name:/^Vježba/}).selectOption('V1.5');
    await button('Otvori vježbu i simulaciju').click();
    await p.getByText('Mjerna postaja i zapisnik pokusa',{exact:true}).click();
    await p.getByLabel(/Moje izračunano ADC očitanje/).fill('2048');
    await button('Zabilježi točku djelitelja').click();
    await p.getByRole('slider',{name:/Otpor LDR-a/}).focus();
    await p.getByRole('slider',{name:/Otpor LDR-a/}).press('Home');
    await p.getByRole('slider',{name:/Otpor LDR-a/}).press('ArrowRight');
    await p.getByLabel(/Moje izračunano ADC očitanje/).fill('3413');
    await button('Zabilježi točku djelitelja').click();
    await button('Probno provjeri spremljene pokuse').click();
    await expect(p.getByText(/3 \/ 10 bodova/)).toBeVisible();
    await button('Moja zbirka').click();
    await p.getByRole('combobox',{name:/^Vježba/}).selectOption('V4.2');
    await button('Otvori vježbu i simulaciju').click();
    await expect(button('Uredi vent_model_ucenik.py')).toBeVisible();
    await button('Odaberi program B').click();
    await expect(button('Pokreni program B')).toBeVisible();
    await button('Odaberi program A').click();
    await expect(button('Pokreni program A')).toBeVisible();
    await go('?izbornik=putanje');
    await p.getByRole('button', { name: /Internet stvari 2/ }).click();
    await expect(p.locator('.g4-list a')).toHaveCount(21);
    await expect(p.getByRole('link', { name: /Z5\.3.*90 min/ })).toHaveAttribute('href', '?putanja=iot2&vjezba=Z5.3');
    await p.getByRole('link', { name: /I14.*Završna postaja/ }).click();
    await button('Pošalji mjerenje s čvora').click();
    await expect(p.getByText('Odgovor 201', { exact: true })).toBeVisible({ timeout: 18000 });
    await p
      .getByLabel('Tijelo zahtjeva (JSON)')
      .fill('{"uredaj":"P1","vrijednost":"24.5","jedinica":"°C","vrijeme":1}');
    await button('Pošalji zahtjev').click();
    await expect(p.getByText('Odgovor 400', { exact: true })).toBeVisible();
    await expect(p.getByRole('heading', { name: 'mjerenja · 1 prikazanih redaka' })).toBeVisible();
    await button('Provjeri na zasebnoj bazi').click();
    await expect(p.getByText(/6 od 6 provjera/)).toBeVisible({ timeout: 30000 });
    await p.getByLabel('Predviđanje, opažanja i zaključak').fill('Sačuvano je jedno valjano mjerenje.');
    await expect(p.getByText('Spremljeno na uređaju', { exact: true })).toBeVisible();
    const dl = p.waitForEvent('download');
    await button('Preuzmi Word zapisnik').click();
    const word = await dl;
    const xml = strFromU8(unzipSync(await readFile(await word.path()))['word/document.xml']);
    assert.match(xml, /Sačuvano je jedno valjano mjerenje/);
    assert.match(xml, /400/);
    const edit = p.getByLabel('Izvor programa');
    const original = await edit.inputValue();
    await edit.fill(original.replace('ulaz.vrijednost > 85', 'ulaz.vrijednost > 20'));
    await button('Pošalji mjerenje s čvora').click();
    await expect(p.getByText('Odgovor 400', { exact: true })).toBeVisible();
    await button('Provjeri na zasebnoj bazi').click();
    await expect(p.getByText(/Doradi · POST pohranjuje jedan zapis/)).toBeVisible({ timeout: 30000 });
    await edit.fill(original);
    await p.getByLabel('Datoteka', { exact: true }).selectOption('model');
    await edit.fill(
      (await edit.inputValue()).replace(
        'naziv: { type: String }',
        'naziv: { type: String }, lokacija: { type: String, default: "A1" }',
      ),
    );
    await button('Ponovno otvori bazu i pregledaj migraciju').click();
    await expect(button('Primijeni migraciju')).toBeVisible();
    await button('Primijeni migraciju').click();
    await expect(p.getByRole('columnheader', { name: 'lokacija' })).toBeVisible();
    await go('?putanja=iot2&vjezba=I5');
    await button('Pošalji mjerenje s čvora').click();
    await expect(p.getByText('Odgovor 201', { exact: true })).toBeVisible();
    await p.getByLabel('Datoteka', { exact: true }).selectOption('model');
    await edit.fill((await edit.inputValue()).replace('naziv: { type: String }',
      'naziv: { type: String }, prostor: { type: String, default: "LAB5" }'));
    await button('Ponovno otvori bazu i pregledaj migraciju').click();
    await button('Primijeni migraciju').click();
    await expect(p.getByRole('columnheader', { name: 'prostor' })).toBeVisible();
    await button('Zabilježi pokus A').click();
    await expect(button('Zamijeni pokus A')).toBeVisible();
    await expect(p.getByText('Spremljeno na uređaju', { exact:true })).toBeVisible();
    await p.locator('a[href="?putanja=iot2&vjezba=I6"]').click();
    await p.getByText('Nastavi projekt iz I5', { exact: true }).click();
    await button('Preuzmi projekt iz I5').click();
    await expect(p.getByRole('columnheader', { name: 'prostor' })).toBeVisible();
    await expect(button('Zabilježi pokus A')).toBeVisible();
    await button('Dohvati mjerenja').click();
    await expect(p.getByRole('heading', { name: 'mjerenja · 1 prikazanih redaka' })).toBeVisible();
    await button('Zabilježi pokus A').click();
    await expect(button('Zamijeni pokus A')).toBeVisible();
    p.once('dialog', dialog => dialog.accept());
    await button('Preuzmi projekt iz I5').click();
    await expect(button('Zabilježi pokus A')).toBeVisible();
    await expect(p.getByText('Spremljeno na uređaju', { exact:true })).toBeVisible();
    await p.locator('a[href="?putanja=iot2&vjezba=I5"]').click();
    await expect(button('Zamijeni pokus A')).toBeVisible();
    await go('?putanja=us2&vjezba=U9');
    await button('Pokreni zadani niz').click();
    await expect(p.getByRole('heading',{ name:'Mjerenje odziva trenutačnog pokusa' })).toBeVisible();
    await button('Zabilježi pokus A').click();
    await p.getByLabel('Histereza · lx').fill('10');
    await button('Pokreni zadani niz').click();
    await expect(p.getByText('Oba traga imaju iste vanjske podražaje i vremena.')).toBeVisible();
    await expect(p.getByText('Bez odziva u promatranom intervalu').first()).toBeVisible();
    await button('Zabilježi pokus B').click();
    const u9download=p.waitForEvent('download');
    await button('Preuzmi Word zapisnik').click();
    const u9word=await u9download;
    const u9xml=strFromU8(unzipSync(await readFile(await u9word.path()))['word/document.xml']);
    assert.match(u9xml,/Podražaji i vremena oba pokusa su isti/);
    assert.match(u9xml,/Bez odziva u promatranom intervalu/);
    await go('?putanja=us2');
    await expect(p.locator('.g4-list a')).toHaveCount(26);
    await expect(p.getByRole('link', { name: /Z5\.3.*90 min/ })).toHaveAttribute('href', '?putanja=us2&vjezba=Z5.3');
    await p.getByRole('link', { name: /PLC01.*Panel i ciklus/ }).click();
    await expect(p.getByRole('heading', { name: 'Panel i ciklus' })).toBeVisible();
    await p
      .getByRole('link', { name: /Ugradbeni sustavi 2/ })
      .first()
      .click();
    await p.getByRole('link', { name: /Z1.*Dodir upravlja/ }).click();
    await button('Dodirni zaslon ILI9341').click();
    await expect(p.getByText('Relej uključen', { exact: true })).toBeVisible();
    await p.getByLabel('Predviđanje, opažanja i zaključak').fill('US ima zaseban zapisnik.');
    await expect(p.getByText('Spremljeno na uređaju', { exact: true })).toBeVisible();
    await go('?putanja=iot2&vjezba=Z1');
    await expect(p.getByLabel('Predviđanje, opažanja i zaključak')).toHaveValue('');
    await go('?putanja=us2&vjezba=U2');
    await button('Provjeri zadani niz').click();
    await expect(p.getByText(/3 od 3 provjera/)).toBeVisible();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await p.getByLabel('Upravljački program').fill('function korak(u,s){ return {broj:0}; }');
    await button('Provjeri zadani niz').click();
    await expect(p.getByText(/0 od 3 provjera/)).toBeVisible();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 85000 });
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
    await go('?putanja=iot2&vjezba=I14');
    await expect(p.getByRole('columnheader', { name: 'lokacija' })).toBeVisible({ timeout: 18000 });
    await button('Dohvati mjerenja').click();
    await expect(p.getByText('Odgovor 200', { exact: true })).toBeVisible();
    await expect(p.getByRole('heading', { name: 'mjerenja · 1 prikazanih redaka' })).toBeVisible();
    assert.deepEqual(errors, []);
  },
);
