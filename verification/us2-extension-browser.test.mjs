import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {unzipSync,strFromU8} from 'fflate';

const require=createRequire(import.meta.url);
const {chromium}=require('../prototypes/avr-offline/ci/node_modules/playwright');
const {expect}=require('../prototypes/avr-offline/ci/node_modules/playwright/test');
const button=(page,name)=>page.getByRole('button',{name,exact:true});

async function download(page,name) {
  const wait=page.waitForEvent('download');
  await button(page,name).click();
  const file=await wait;
  assert.equal(await file.failure(),null);
  return readFile(await file.path());
}
async function capture(page,slot,mark) {
  await button(page,'Izvedi i zabilježi trag').click();
  await expect(page.getByRole('table',{name:slot+' · odaberi redak za dokaz'})).toBeVisible();
  if (mark) {
    const prefix=slot==='Pokus A'?'A':'B';
    await button(page,'Označi redak '+mark+' · '+prefix).click();
  }
}
async function prepareVoice(page,path) {
  const src=path==='us2'?'kod klupa':'na južnoj gredici';
  const suffix=path==='us2'?'Klupe':'južnu gredicu';
  await page.getByLabel('Vlastito pravilo za '+suffix+' · uključi',{exact:true}).fill('uključi svjetlo '+src);
  await page.getByLabel('Vlastito pravilo za '+suffix+' · isključi',{exact:true}).fill('isključi svjetlo '+src);
  if (path==='iot2') {
    await expect(page.getByText('Predprovjera · dva dodira i senzor T1 (10–25 min)',{exact:true})).toHaveCount(0);
    return;
  }
  await page.getByText('Predprovjera · dva dodira i senzor T1 (10–25 min)',{exact:true}).click();
  await page.getByRole('combobox',{name:'Izlaz slike upravljača',exact:true}).selectOption('Ulaz prikaza');
  await page.getByRole('combobox',{name:'Izlaz koordinata dodira',exact:true}).selectOption('Ulaz upravljača');
  await button(page,'Pošalji dodir (160, 90)').click();
  await button(page,'Pošalji dodir (120, 150)').click();
  await expect(page.getByRole('table',{name:'Trag dodira u učionici'}).getByText('0, 1',{exact:true})).toHaveCount(2);
  await page.getByText('Radionica T1 · označi nulu, prekid i nevaljano mjerenje',{exact:true}).click();
  for (const [index,answer] of [['2','izmjerena nula'],['3','izostalo očitanje']]) {
    await page.getByRole('combobox',{name:'Vrijeme mjerenja T1',exact:true}).selectOption(index);
    await page.getByRole('combobox',{name:'Moja oznaka očitanja T1',exact:true}).selectOption(answer);
    await button(page,'Priloži označeni redak zapisniku').click();
  }
  await page.getByLabel(/^Kako graf prikazuje 08:04/).fill('Nula je točka na grafu. Prekid ne daje temperaturu.');
  const duration=await page.locator('audio').first().evaluate(audio=>new Promise((resolve,reject)=>{
    audio.addEventListener('loadedmetadata',()=>resolve(audio.duration),{once:true});
    audio.addEventListener('error',()=>reject(Error('Lokalni WAV nije učitan.')),{once:true});
    audio.preload='metadata';
    audio.load();
  }));
  assert.ok(Number.isFinite(duration)&&duration>0);
}

async function complete(page,root,path,id) {
  await page.goto(root+'?putanja='+path);
  await page.locator('.year-list').getByRole('link',{name:new RegExp('^'+id.replace('.','\\.')+' ·')}).click();
  const prediction='Predviđam prvi različiti izlaz. '+path+'/'+id;
  await page.getByLabel('Predviđanje prije prvog pokusa').fill(prediction);
  if (id==='Z3.5') await prepareVoice(page,path);
  const mark = id==='Z6.6'?4:2;
  await capture(page,'Pokus A',mark);
  await expect(page.getByText('Spremljeno na uređaju',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Predviđanje prije prvog pokusa')).toHaveValue(prediction);
  await button(page,'Pokus B').click();
  if (id==='Z3.5') await page.getByLabel('Prvi prijepis za A ili B',{exact:true}).fill('Uključi svjetlo.');
  if (id==='Z6.6') await page.getByRole('combobox',{name:'Pravilo udaljenog pokazivača',exact:true}).selectOption('Najnovije vrijeme mjerenja');
  if (id==='U5.4') await page.getByRole('combobox',{name:'Ime na kartici usluge',exact:true}).selectOption('rasvjeta.skola.test');
  await capture(page,'Pokus B',mark);
  const csv=(await download(page,'Preuzmi trag B (CSV)')).toString('utf8');
  assert.match(csv,id==='Z3.5'?/Potrebna dopuna/:id==='Z6.6'?/08:03:12/:/nije provjerena/);
  await button(page,'Neovisna provjera').click();
  if (id==='Z3.5') await page.getByLabel(/^Naredba za (drugu zonu|sjevernu gredicu)/).fill(
    path==='us2'?'Uključi svjetlo kod ploče.':'Uključi svjetlo na sjevernoj gredici.');
  if (id==='U5.4') {
    await page.getByRole('combobox',{name:'Ime na kartici usluge',exact:true}).selectOption('brava.skola.test');
    await page.getByRole('combobox',{name:'Lokalni datum u neovisnoj probi isteka',exact:true}).selectOption('2026-11-01');
  }
  await capture(page,'Neovisna provjera');
  const answers=id==='Z3.5'?['0,1','1,1','2 zona']:id==='U5.4'?['ime','ovlast da','2 ne']:
    ['08:02','2, 08:04',(path==='us2'?'P1-02':'G2-121')+' 08:03'];
  const inputs=page.getByRole('group',{name:'Tumačenje traga'}).getByRole('textbox');
  for (const [index,value] of answers.entries()) await inputs.nth(index).fill(value);
  await expect(page.getByText('Samoprovjera · 10/10 bodova',{exact:true})).toBeVisible();
  await button(page,'Pokus B').click();
  await button(page,'Označi redak 1 · B').click();
  await expect(page.getByText('Samoprovjera · 8/10 bodova',{exact:true})).toBeVisible();
  await button(page,'Označi redak '+mark+' · B').click();
  const draft=JSON.parse((await download(page,'Izvezi rad (JSON)')).toString('utf8'));
  assert.equal(draft.path,path);
  assert.equal(draft.unit,id);
  assert.deepEqual(Object.keys(draft.traceWorksheet.captures),['A','B','N']);
  assert.deepEqual(draft.traceWorksheet.selected,{A:mark-1,B:mark-1});
  const xml=strFromU8(unzipSync(await download(page,'Preuzmi Word zapisnik'))['word/document.xml']);
  for (const value of [prediction,'Pokus A','Pokus B','Neovisna provjera',...answers]) assert.ok(xml.includes(value),value);
  if (id==='Z3.5'&&path==='us2') {
    for (const item of ['(160, 90)','(120, 150)','08:04','08:06','Nula je točka na grafu.']) assert.ok(xml.includes(item),item);
  }
  await expect(page.getByText('Spremljeno na uređaju',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Samoprovjera · 10/10 bodova',{exact:true})).toBeVisible();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+'/'+id+' horizontal overflow');
}
test('production extensions preserve independent path evidence, exports, offline WAV and a mid-lesson checkpoint', {timeout:180000}, async t=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const [address]=await once(server.stdout,'data');
  const root=/http:\/\/127\.0\.0\.1:\d+\//.exec(String(address))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE || undefined});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto(root);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:80000});
  const stopped=once(server,'exit');
  server.kill();
  await stopped;
  await assert.rejects(fetch(root));
  for (const id of ['Z3.5','Z6.6','U5.4']) await complete(page,root,'us2',id);
  await page.setViewportSize({width:1280,height:800});
  for (const id of ['Z3.5','Z6.6']) await complete(page,root,'iot2',id);
  await page.goto(root+'?putanja=us2&vjezba=Z3.5');
  await expect(page.getByLabel('Predviđanje prije prvog pokusa')).toHaveValue('Predviđam prvi različiti izlaz. us2/Z3.5');
  assert.deepEqual(errors,[]);
});
