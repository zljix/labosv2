import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';

const require = createRequire(import.meta.url);
const {chromium, expect} = require('../prototypes/avr-offline/ci/node_modules/playwright/test');
const lessons = JSON.parse(await readFile(new URL('../src/putanje/grade4.json', import.meta.url), 'utf8'));

test('Godišnji plan, povratak na odabir i dijelovi radne postaje', {timeout: 300000}, async t => {
  const server = spawn(process.execPath, ['start-local.mjs'], {env: {...process.env, LAB_LOCAL_PORT:'0'}});
  t.after(() => server.kill());
  const [message] = await once(server.stdout, 'data');
  const root = String(message).match(/http:\/\/127\.0\.0\.1:\d+\//)[0];
  const browser = await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());

  for (const width of [320,390,768,1280]) {
    const page = await browser.newPage({viewport:{width,height:844}});
    const go = search => page.goto(root + '?' + search);
    const query = page.getByLabel('Pronađi dvosat');
    for (const path of ['iot2','us2']) {
      const expected = lessons.filter(l => l[path] > 0).sort((a,b) => a[path]-b[path]);
      await go('putanja=' + path);
      const links = page.locator('.year-list a');
      await expect(links).toHaveCount(expected.length);
      const routes = await links.evaluateAll(items => items.map(a => a.getAttribute('href')));
      assert.deepEqual(routes, expected.map(l => '?' + new URLSearchParams(l.kind === 'plc' ?
        {plc:l.id,povratak:path} : {putanja:path,vjezba:l.id})));
      await query.fill('s-z1.1'); // accept Croatian letters typed without diacritics
      await expect(links).toHaveCount(1);
      const physical = expected.find(l=>l.id === 'Š-Z1.1');
      await expect(links).toHaveText(new RegExp(physical.id));
      assert.equal(await links.locator('..').getAttribute('value'), String(physical[path]));
      await page.getByLabel('Prikaži termine').selectOption('simulator');
      await expect(links).toHaveCount(0);
      await expect(page.getByRole('status')).toContainText('Nema termina');
      await page.getByRole('button',{name:'Prikaži sve termine'}).click();
      const sample = expected.find(l=>l.id === 'Z2.2');
      await query.fill(String(sample[path]));
      await expect(links).toHaveCount(1);
      await expect(links).toContainText(sample.title);
      await links.click();
      const nav = page.getByRole('navigation', {name:'Dijelovi dvosata'});
      const button = name => page.getByRole('button',{name,exact:true});
      await nav.getByRole('button',{name:'Pokus',exact:true}).click();
      await button('Pokreni zadani niz').click();
      await button('Zabilježi pokus A').click();
      await nav.getByRole('button',{name:'Zapisnik',exact:true}).click();
      await page.getByLabel('Opažanja i zaključak').fill('Nula je izmjerena.');
      for (const name of ['Rezultat','Predaja','Zadatak']) {
        await nav.getByRole('button',{name,exact:true}).click();
        const target = page.locator('#g4-' + name.toLowerCase());
        await expect(target).toBeFocused();
        const rect = await target.boundingBox(), bar = await nav.boundingBox();
        assert.ok(rect.y >= bar.y + bar.height - 1 && rect.y < 844,JSON.stringify({name,width,rect,bar}));
      }
      await expect(page.getByText('Pokus A · zabilježen · Pokus B · prazan')).toBeVisible();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
      await page.getByRole('link',{name:path === 'iot2'?'← Internet stvari 2':'← Ugradbeni sustavi 2',exact:true}).click();
      await expect(query).toHaveValue(String(sample[path]));
      await expect(links).toHaveCount(1);
    }
    await page.context().close();
  }
  const page = await browser.newPage({viewport:{width:390,height:844}});
  // Every non-PLC dvosat uses the shared workspace. PLC opens its own panel.
  for (const path of ['iot2','us2']) {
    for (const lesson of lessons.filter(l => l[path] && l.kind !== 'plc')) {
      await page.goto(root+'?'+new URLSearchParams({putanja:path,vjezba:lesson.id}), {waitUntil:'domcontentloaded'});
      const nav = page.getByRole('navigation', {name:'Dijelovi dvosata'});
      await nav.waitFor();
      const destinations = await nav.getByRole('button').evaluateAll(buttons => buttons.map(button => {
        const label = button.textContent, targets = document.querySelectorAll('#g4-' + label.toLowerCase());
        return targets.length === 1 ? label : null;
      }));
      assert.deepEqual(destinations,['Kontekst','Zadatak','Pokus','Rezultat','Zapisnik','Predaja'],path+'/'+lesson.id);
    }
  }
});
