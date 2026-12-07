import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { calibrateScreen } from './touch-calibration-browser-fixture.mjs';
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
    await p.getByText('Pojedinačne vježbe i materijali',{exact:true}).click();
    await p.getByRole('combobox',{name:/^Vježba/}).selectOption('V1.5');
    await p.getByRole('button',{name:/^Otvori pojedinačnu vježbu V1\.5 ·/}).click();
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
    await p.getByRole('button',{name:/^Otvori pojedinačnu vježbu V4\.2 ·/}).click();
    await expect(button('Uredi vent_model_ucenik.py')).toBeVisible();
    await button('Odaberi program B').click();
    await expect(button('Pokreni program B')).toBeVisible();
    await button('Odaberi program A').click();
    await expect(button('Pokreni program A')).toBeVisible();
    await go('?izbornik=putanje');
    await p.getByRole('button', { name: /Internet stvari 2/ }).click();
    await expect(p.locator('.year-list li')).toHaveCount(61);
    await p.getByText('Izvorne teme i izborni PLC pokusi').click();
    await expect(p.locator('.g4-list a')).toHaveCount(24);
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
    await expect(p.locator('.year-list li')).toHaveCount(49);
    await p.getByText('Izvorne teme i izborni PLC pokusi').click();
    await expect(p.locator('.g4-list a')).toHaveCount(33);
    await expect(p.getByRole('link', { name: /Z5\.3.*90 min/ })).toHaveAttribute('href', '?putanja=us2&vjezba=Z5.3');
    await p.locator('.year-list').getByRole('link', { name: /PLC01.*Panel i ciklus/ }).click();
    await expect(p.getByRole('heading', { name: 'Panel i ciklus' })).toBeVisible();
    await p
      .getByRole('link', { name: /Ugradbeni sustavi 2/ })
      .first()
      .click();
    await p.getByText('Izvorne teme i izborni PLC pokusi').click();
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

test('28E opens independent pilot projects and retains a relay experiment through offline reopening', {timeout:100000},async(t)=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const [addr]=await once(server.stdout,'data');
  const root=/http:\/\/127\.0\.0\.1:\d+\//.exec(String(addr))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE||undefined,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  async function open(id){
    await p.goto(root+'?izbornik=putanje');
    await p.getByRole('button',{name:/Internet stvari 1/}).click();
    await p.getByLabel('Dvosat · 90 min').selectOption(id);
    const title=await p.getByLabel('Dvosat · 90 min').locator('option:checked').innerText();
    const launch=p.getByRole('button',{name:'Otvori '+title.replace(/^\d+\. /,'')+' · MicroPython',exact:true});
    await expect(launch).toHaveClass(/primary/);
    await launch.click();
    await expect(p.getByRole('heading',{name:new RegExp('^'+id)})).toBeVisible();
  }
  await open('IO1-13');
  await p.getByLabel('Moje predviđanje').fill('Alarm će proći između dvaju očitanja.');
  await p.getByLabel('Trajanje (s)').selectOption('2');
  await p.getByText('Prikaži vremensku crtu i provjeri predviđanje').click();
  await expect(p.getByText('2 s · detektirana vremena (s): 4',{exact:true})).toBeVisible();
  const file=p.waitForEvent('download');await p.getByRole('button',{name:'Preuzmi Word zapisnik dvosata'}).click();
  assert.equal((await file).suggestedFilename(),'IO1-13-zapisnik.docx');
  await open('IO1-12');
  await expect(p.getByLabel('Moje predviđanje')).toHaveValue('');
  await open('IO1-13');
  await expect(p.getByLabel('Moje predviđanje')).toHaveValue('Alarm će proći između dvaju očitanja.');
  await p.goto(root+'?putanja=us2&vjezba=U9.2');
  await p.getByLabel('Predviđeni broj preklapanja').fill('8');
  await p.getByRole('button',{name:'Izvedi i zabilježi niz'}).click();
  await p.getByLabel('Poluširina histereze (lx)').fill('5');
  await p.getByLabel('Predviđeni broj preklapanja').fill('2');
  await p.getByRole('button',{name:'Izvedi i zabilježi niz'}).click();
  await p.getByLabel(/Donja i gornja granica/).fill('195 205');
  await expect(p.getByText(/^Ostvareno ·/)).toHaveCount(4);await expect(p.getByText('Spremljeno na uređaju',{exact:true})).toBeVisible();
  await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await ctx.setOffline(true);await p.reload();
  await expect(p.getByText(/^Ostvareno ·/)).toHaveCount(4);await expect(p.getByRole('table',{name:'Vremenski trag posljednjeg pokusa'}).locator('tbody tr')).toHaveCount(14);
  await expect(p.getByRole('table',{name:'Usporedba spremljenih nizova rasvjete'}).locator('tbody tr')).toHaveCount(2);
  assert.deepEqual(errors,[]);
});

test('28F combines both programs, carries the real I5 database to I6 and keeps the virtual submission available offline',{timeout:140000},async(t)=>{
 const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
 t.after(()=>server.kill());const [address]=await once(server.stdout,'data'),root=/http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
 const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE||undefined,args:['--no-sandbox']});
 t.after(()=>browser.close());const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const btn=name=>p.getByRole('button',{name,exact:true});
 async function zip(name){const wait=p.waitForEvent('download');await btn(name).click();const dl=await wait;return unzipSync(await readFile(await dl.path()));}
 async function seal(){await btn('Spremi inačicu za predaju').click();await expect(btn('Preuzmi inačicu 1')).toBeVisible({timeout:15000});return zip('Preuzmi inačicu 1');}
 await p.goto(root+'?izbornik=putanje');await p.getByRole('button',{name:/Internet stvari 1/}).click();
 await p.getByLabel('Dvosat · 90 min').selectOption('C1-01');await btn('Otvori C1-01 · Od vlastite poruke do reakcije modela · MicroPython').click();
 await p.getByLabel('Izmjereni ulazi, izlazi i jedinice').fill('Nakon restarta očitana je moja poruka.');
 await btn('2. dio · V1.1').click();await expect(btn('1. dio · P0')).toBeEnabled({timeout:10000});await p.getByLabel('Izmjereni ulazi, izlazi i jedinice').fill('Drugi pokus: 24 pa 29 °C.');
 const pkg=await seal();
 for(const id of ['P0','V1.1']){
  assert(pkg['pocetno/iot-'+id+'.zip']);const part=unzipSync(pkg['predaja/iot-'+id+'.zip']);assert.match(strFromU8(part['dvosat-mjerenja.txt']),id==='P0'?/poruka/:/29 °C/);
 }
 assert(strFromU8(unzipSync(pkg['predaja/Zapisnik.docx'])['word/document.xml']).includes('29 °C'));
 await btn('1. dio · P0').click();await expect(p.getByLabel('Izmjereni ulazi, izlazi i jedinice')).toHaveValue(/moja poruka/);
 await p.goto(root+'?putanja=iot2&vjezba=I5.3');
 await btn('Učitaj početni primjer s dva mjerenja').click();await expect(btn('Učitaj početni primjer s dva mjerenja')).toBeEnabled({timeout:15000});
 await p.getByLabel('Predviđanje, opažanja i zaključak').fill('I5 zaključak');
 const a=await seal(),before=JSON.parse(strFromU8(a['predaja/I5.3.json']));assert(before.bytes);assert.equal(JSON.parse(strFromU8(a['pocetno/I5.3.json'])).bytes,before.bytes);
 await p.goto(root+'?putanja=iot2&vjezba=I6.1');await p.getByText('Nastavi projekt iz I5.3',{exact:true}).click();
 await btn('Preuzmi projekt iz I5.3').click();await expect(p.getByText(/Projekt iz I5.3 spreman je/)).toBeVisible();
 await expect(p.getByLabel('Predviđanje, opažanja i zaključak')).toHaveValue('');
 await btn('Dohvati mjerenja').click();await expect(p.getByText('Odgovor 200',{exact:true})).toBeVisible({timeout:15000});
 const b=await seal(),initial=JSON.parse(strFromU8(b['pocetno/I6.1.json'])),finished=JSON.parse(strFromU8(b['predaja/I6.1.json']));
 assert.equal(initial.bytes,before.bytes);assert.equal(initial.logs.length,0);assert.equal(finished.logs.at(-1).response.tijelo.length,2);
 await p.goto(root+'?putanja=iot2&vjezba=I12.3');
 await p.getByLabel('Prazan niz',{exact:true}).fill('Nema uzoraka za odabrani raspon.');
 await btn('Dohvati mjerenja').click();
 await expect(p.locator('.g4-response')).toContainText('Nema uzoraka za odabrani raspon.');
 const client=await seal();
 assert.equal(JSON.parse(strFromU8(client['predaja/I12.3.json'])).clientLabels.empty,'Nema uzoraka za odabrani raspon.');
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await p.reload();const restored=await zip('Preuzmi inačicu 1');assert.deepEqual(restored,client);
 await ctx.setOffline(false);
 await p.goto(root+'?putanja=us2&vjezba='+encodeURIComponent('Š-Z1.1'));
 await expect(p.getByRole('heading',{name:/Arhivirana vježba/})).toBeVisible();
 await expect(p.getByLabel(/Dodaj dokaz/)).toHaveCount(0);
 await expect(btn('Spremi inačicu za predaju')).toHaveCount(0);
 assert.deepEqual(errors,[]);
});

test('US1-20 reopens the active network part in the US catalog and keeps its notes', {timeout:60000}, async t => {
  const server = spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(() => server.kill());
  const [address] = await once(server.stdout,'data');
  const root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
  const browser = await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(root+'?izbornik=putanje');
  await page.getByRole('button',{name:/Ugradbeni sustavi 1/}).click();
  const select = page.getByLabel('Dvosat · 90 min');
  await select.selectOption('US1-20');
  const launch = page.getByRole('button',{name:'Otvori US1-20 · Mrežna priprema demonstracije prototipa · MicroPython',exact:true});
  await launch.click();
  const second = page.getByRole('button',{name:'2. dio · V2.3',exact:true});
  await second.click();
  await expect(second).toBeDisabled();
  await expect(page.getByRole('heading',{name:/^V2\.3 ·/})).toBeVisible();
  const note = page.getByLabel('Izmjereni ulazi, izlazi i jedinice');
  await note.fill('Potvrda uređaja u drugom dijelu.');
  await page.getByRole('button',{name:'Moja zbirka',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Ugradbeni sustavi · 3. razred'})).toBeVisible();
  await expect(select).toHaveValue('US1-20');
  await launch.click();
  await expect(second).toBeDisabled();
  await expect(note).toHaveValue('Potvrda uređaja u drugom dijelu.');
});

test('I6.1 bilježi poslani zahtjev i odgovor uz HTTP klijent', {timeout: 90000}, async t => {
  const server = spawn(process.execPath, ['start-local.mjs'], {env: {...process.env, LAB_LOCAL_PORT: '0'}});
  t.after(() => server.kill());
  const [address] = await once(server.stdout, 'data');
  const root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
  const browser = await chromium.launch({executablePath: process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());
  const p = await browser.newPage({viewport: {width: 390, height: 844}});
  const btn = name => p.getByRole('button', {name, exact: true});
  const body = p.getByLabel('Tijelo zahtjeva (JSON)');
  const recordA = btn('Zabilježi pokus A'), recordB = btn('Zabilježi pokus B');
  const send = async status => {
    await btn('Pošalji zahtjev').click();
    await expect(p.locator('.g4-response strong')).toHaveText('Odgovor ' + status);
    await expect(btn('Pošalji zahtjev')).toBeEnabled();
  };
  await p.goto(root + '?putanja=iot2&vjezba=I6.1');
  await expect(recordA).toBeDisabled();
  await btn('Učitaj početni primjer s dva mjerenja').click();
  await expect(p.getByRole('heading', {name: 'mjerenja · 2 prikazanih redaka'})).toBeVisible();
  await p.getByLabel('HTTP metoda').selectOption('GET');
  await p.getByLabel('Putanja zahtjeva').fill('/mjerenja/1');
  await body.fill('');
  await send(200);
  const a = await recordA.boundingBox(), response = await p.locator('.g4-response').boundingBox();
  assert.ok(a.y >= response.y + response.height && a.y - response.y - response.height <= 32);
  await recordA.click();
  const code = p.getByLabel('Izvor programa');
  const source = await code.inputValue();
  await code.fill(source + '\n// bilješka');
  await expect(recordB).toBeDisabled();
  await btn('Umetni primjer za POST').click();
  const example = JSON.parse(await body.inputValue());
  assert.equal(example.vrijednost, 24.5);
  await expect(recordB).toBeDisabled();
  await body.fill(JSON.stringify({...example, vrijednost:'24.5'}));
  await send(400);
  await expect(p.getByRole('heading', {name: 'mjerenja · 2 prikazanih redaka'})).toBeVisible();
  await btn('Umetni primjer za POST').click();
  await expect(recordB).toBeDisabled();
  await send(201);
  const posted = JSON.parse(await p.locator('.g4-response pre').innerText());
  await recordB.click();
  await p.getByLabel('HTTP metoda').selectOption('GET');
  await body.fill('');
  for (const id of [1, posted.id]) {
    await p.getByLabel('Putanja zahtjeva').fill('/mjerenja/' + id);
    await send(200);
    await expect(p.locator('.g4-response pre')).toContainText('"id": ' + id);
  }
  await expect(p.getByText('Spremljeno na uređaju', {exact:true})).toBeVisible();
  await p.reload();
  await p.getByText('Pokus B · POST /mjerenja → HTTP 201', {exact: true}).click();
  await expect(p.locator('details[open] pre').filter({hasText:'24.5'}).first()).toBeVisible();
  const download = async name => {
    const ready = p.waitForEvent('download');
    await btn(name).click();
    return readFile(await (await ready).path());
  };
  const draft = JSON.parse(await download('Izvezi rad (JSON)'));
  assert.equal(draft.experiments.A.response.tijelo.id, 1);
  assert.deepEqual(draft.experiments.B.response, {status:201, tijelo:posted});
  const xml = strFromU8(unzipSync(await download('Preuzmi Word zapisnik'))['word/document.xml']);
  assert.match(xml, /Pokus B[\s\S]*?Odgovor 201 · [^<]*24\.5/);
  // A 30B work file already has the replay recipe, but has no saved response.
  for (const saved of Object.values(draft.experiments)) delete saved.response;
  for (const log of draft.logs) delete log.currentProgram;
  await p.getByText('Uvezi ranije spremljen rad', {exact: true}).click();
  await p.getByLabel('Uvezi rad', {exact: true}).setInputFiles({
    name:'30B.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(draft))
  });
  await expect(btn('Zamijeni pokus B')).toBeDisabled();
  await expect(p.getByText('Pokus B · POST /mjerenja', {exact:true})).toBeVisible();
});

test('Prikaz plastenika čita iste retke spremljenih pokusa A i B kao radni list', { timeout: 90000 }, async t => {
  const server = spawn(process.execPath, ['start-local.mjs'], { env: { ...process.env, LAB_LOCAL_PORT: '0' } });
  t.after(() => server.kill());
  const [address] = await once(server.stdout, 'data');
  const root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
  const browser = await chromium.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const button = name => page.getByRole('button', { name, exact: true });
  const scene = page.getByRole('region', { name: 'Interaktivni prikaz pokusa', exact: true });
  for (const [path, id, replay] of [
    ['iot2', 'Z4.1', 'Ponovi A na odabranoj udaljenosti'],
    ['us2',  'Z4.2', 'Ponovi A s odabranim pristupnikom'],
    ['us2',  'Z6.3', 'Ponovi A s prekidom nakon prvog uzorka'],
    ['iot2', 'Z6.4', 'Ponovi A s povratkom veze na zadnjem uzorku'],
  ]) {
    await page.goto(root + '?' + new URLSearchParams({ putanja: path, vjezba: id }));
    await expect(scene).toHaveCount(1);
    await expect(button('Pokus A')).toBeDisabled();
    await button('Pokreni prvi niz').click();
    await expect(scene.getByRole('slider')).toBeVisible();
    await button('Zabilježi pokus A').click();
    if (id === 'Z4.1') await page.getByLabel('Udaljenost · m', { exact: true }).fill('120');
    if (id === 'Z4.2') await page.getByLabel('Pristupnik dostupan', { exact: true }).uncheck();
    await button(replay).click();
    await button('Zabilježi pokus B').click();
    for (const slot of ['A', 'B']) {
      await button('Pokus ' + slot).click();
      if (id.startsWith('Z4')) {
        await scene.getByRole('slider').press('Home');
        if (id === 'Z4.2') await scene.getByRole('slider').press('ArrowRight');
        await expect(scene.locator('.lab-net-status')).toHaveText(slot === 'A' ? 'Paket je isporučen' : 'Paket nije isporučen');
      } else {
        const onlineAtEnd = (id === 'Z6.3') === (slot === 'A');
        await expect(scene.locator('[data-field="remote-id"]')).toHaveText(onlineAtEnd ? 'T-5000' : 'T-1000');
      }
    }
  }
});

test('Z1.4 keeps both subjects’ five-point calibrations separate across offline reopening', {timeout: 150000}, async t => {
  const server = spawn(process.execPath, ['start-local.mjs'], {env: {...process.env, LAB_LOCAL_PORT: '0'}});
  t.after(() => server.kill());
  const [address] = await once(server.stdout, 'data');
  const root = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
  const engine = process.env.LAB_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({executablePath: process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(() => browser.close());
  const context = await browser.newContext({viewport: {width: 390, height: 844}, acceptDownloads: true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(root + '?izbornik=putanje');
  await page.getByRole('button', {name: /Internet stvari 2/}).click();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, {timeout: 80000});
  const stopped = once(server, 'exit');
  server.kill();
  await stopped;
  await assert.rejects(fetch(root));

  for (const path of ['iot2', 'us2']) {
    if (path === 'us2') {
      await page.setViewportSize({width: 1280, height: 800});
      await page.goto(root + '?putanja=us2');
    }
    await page.locator('.year-list').getByRole('link', {name: /Z1\.4 ·/}).click();
    await expect(page.getByLabel('Predviđanje za K1 (x, y)', {exact:true})).toHaveValue('');
    if (path === 'us2') {
      const bench = await page.locator('.calibration-bench').boundingBox();
      assert.ok(bench && bench.width >= 600 && bench.height < bench.width,
        'The desktop layout needs room for the screen and controls side by side');
    }
    await calibrateScreen(page, path, () => page.reload());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.goto(root + '?putanja=iot2&vjezba=Z1.4');
  await expect(page.getByLabel('Predviđanje za K1 (x, y)', {exact:true})).toHaveValue('182, 112');
  await expect(page.getByLabel('Smjer osi x')).toHaveValue('reverse');
  await expect(page.getByLabel('Smjer osi y')).toHaveValue('normal');
  await expect(page.getByRole('button', {name: 'Zamijeni pokus B', exact: true})).toBeVisible();
  assert.deepEqual(errors, []);
});
