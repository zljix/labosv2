import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { unzipSync, strFromU8 } from 'fflate';

const require = createRequire(import.meta.url);
const {expect} = require('../prototypes/avr-offline/ci/node_modules/playwright/test');

export async function calibrateScreen(page, path, reopenAfterA) {
  const button = name => page.getByRole('button', {name, exact: true});
  const axis = name => page.getByRole('combobox', {name: 'Smjer osi ' + name, exact: true});
  const prediction = i => page.getByLabel('Predviđanje za K' + i + ' (x, y)', {exact: true});
  const measure = button('Izvedi svih pet dodira');
  const table = page.getByRole('table', {name: 'Pet dodira uz odabrano preslikavanje', exact: true});
  const iot = path === 'iot2';
  const predictions = iot ? ['182, 112', '15, 294'] : ['200, 297', '69, 97'];
  const rightAxis = iot ? 'x' : 'y', wrongAxis = iot ? 'y' : 'x';
  const maxPoint = iot ? 'K2' : 'K1', maxError = iot ? 209 : 275;
  async function rows() {
    await expect(table.locator('tbody tr')).toHaveCount(5);
    return table.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(td => td.textContent)));
  }
  await expect(measure).toBeDisabled();
  await expect(axis(rightAxis)).toBeDisabled();
  await expect(button('Zabilježi pokus A')).toBeDisabled();
  await button('R2').click();
  await expect(page.getByRole('figure', {name: /^Cilj R2.*izračunani položaj/})).toBeVisible();
  await button('K1').click();
  await expect(page.getByRole('img', {name: /^Cilj K1/})).not.toHaveAttribute('aria-label', /izračunani/);
  await prediction(1).fill(predictions[0]);
  await prediction(2).fill(predictions[1]);
  await measure.click();
  const initial = await rows();
  assert.deepEqual(initial.map(row => row[0]), ['R1', 'R2', 'R3', 'K1', 'K2']);
  assert.deepEqual(initial.slice(3).map(row => row[3]), predictions);
  await button('Zabilježi pokus A').click();
  await expect(page.getByText('Spremljeno na uređaju', {exact: true})).toBeVisible();
  await reopenAfterA();
  await expect(button('Zamijeni pokus A')).toBeVisible();
  await expect(prediction(1)).toHaveValue(predictions[0]);
  await expect(prediction(2)).toBeDisabled();

  await axis(wrongAxis).selectOption('reverse');
  await expect(button('Zabilježi pokus B')).toBeDisabled();
  await measure.click();
  const wrong = await rows();
  assert.ok(wrong.slice(3).every(row => row[3] !== row[1]));
  await axis(wrongAxis).selectOption('normal');
  await axis(rightAxis).selectOption('reverse');
  await measure.click();
  const fixed = await rows();
  assert.deepEqual(fixed.map(row => row.slice(0, 3)), initial.map(row => row.slice(0, 3)));
  for (const row of fixed) {
    assert.equal(row[3], row[1]);
    assert.equal(row[4], '0, 0');
  }
  await button('Zabilježi pokus B').click();
  await page.getByLabel('Dodatni x (px)').fill('73');
  await page.getByLabel('Dodatni y (px)').fill('118');
  await button('Ispitaj dodatni dodir').click();
  await expect(page.getByRole('status', {name:'Dodatni dodir'})).toContainText('izračunani položaj (73, 118) px · odstupanje (0, 0) px');
  assert.deepEqual(await rows(), fixed);

  await page.getByLabel('Kontrolna točka s najvećom pogreškom u A').selectOption(maxPoint);
  await page.getByLabel('Najveća pogreška u A (px)').fill(String(maxError));
  await page.getByLabel('Najveća pogreška u B (px)').fill('0');
  const conclusion = 'Na osi ' + rightAxis + ' najveća se pogreška smanjila s ' + maxError + ' px na 0 px.';
  await page.getByLabel('Opažanja i zaključak').fill(conclusion);
  await expect(page.getByText('Spremljeno na uređaju', {exact: true})).toBeVisible();

  const ready = page.waitForEvent('download');
  await button('Preuzmi Word zapisnik').click();
  const word = await readFile(await (await ready).path());
  const xml = strFromU8(unzipSync(word)['word/document.xml']);
  for (const [slot, rows] of [['A', initial], ['B', fixed]]) {
    const afterHeading = xml.split('>Pokus ' + slot + '<')[1];
    const table = afterHeading?.match(/<w:tbl>.*?<\/w:tbl>/s)?.[0];
    assert.ok(table, 'Missing Word table for ' + slot);
    const wordRows = [...table.matchAll(/<w:tr>(.*?)<\/w:tr>/gs)].slice(1)
      .map(row => [...row[1].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(cell => cell[1]));
    assert.deepEqual(wordRows, rows);
  }
  assert.ok(xml.includes('Smjer ' + rightAxis + ' = obrnut'));
  assert.ok(xml.includes('K1 · ' + predictions[0]));
  assert.ok(xml.includes(conclusion));
  return word;
}
