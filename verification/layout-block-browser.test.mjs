import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {unzipSync,strFromU8} from 'fflate';
import {compileS3} from '../scripts/s3-compile.mjs';
const {chromium,expect}=createRequire(import.meta.url)('../prototypes/avr-offline/ci/node_modules/playwright/test');
test('Pupil downloads OLED images and reads a saved SD block in a fresh run',{timeout:120000,skip:!process.env.LAB_WASM_CXX},async t=>{
  const server=spawn(process.execPath,['start-local.mjs'],{env:{...process.env,LAB_LOCAL_PORT:'0'}});
  t.after(()=>server.kill());
  const root=/http:\/\/127\.0\.0\.1:\d+\//.exec(String((await once(server.stdout,'data'))[0]))[0];
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER_EXECUTABLE||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  async function open(key){
    await page.goto(root);await page.getByRole('button',{name:/^Zbirka/}).first().click();
    await page.getByRole('combobox',{name:/Pločica i jezik/}).selectOption(key==='OP-12'?'s3-cpp':key==='OP-13'?'uno':'micropython');
    await page.getByLabel('Pretraži projekte').fill(key);
    await page.getByRole('button',{name:'Otvori projekt',exact:true}).click();
  }
  async function edit(source){
    await page.getByRole('button',{name:'Uredi program pokusa'}).click();
    const editor=page.locator('.cm-content:visible');await editor.click();await editor.press('ControlOrMeta+a');await page.keyboard.insertText(source);
  }
  async function run(){
    await page.getByRole('button',{name:'Pokreni',exact:true}).click();
    await page.getByRole('button',{name:'Upute',exact:true}).filter({visible:true}).first().click();
  }
  async function word(code){
    const waiting=page.waitForEvent('download');await page.getByRole('button',{name:'Preuzmi radni list '+code+' za Word'}).click();
    return unzipSync(await readFile(await (await waiting).path()));
  }
  await open('OP-12');
  const p=JSON.parse(await readFile('.build/school-catalog/OP-12-s3-cpp.json','utf8'));
  p.files['main.ino']=p.files['main.ino'].replace(/oled.drawStr\(0, 10,[\s\S]*?oled.drawFrame\(100, 0, 28, 64\);/,
    'oled.setFontMode(1); oled.drawPixel(0,0); oled.drawPixel(127,0); oled.drawPixel(0,63); oled.drawPixel(127,63); oled.drawStr(8,20,"LAB"); oled.drawStr(14,count % 2 ? 40 : 20,"BUS");');
  const artifact=await compileS3(p);
  await page.evaluate(a=>localStorage.setItem('esp32-lab-avr-cache-v2',JSON.stringify([a])),artifact);
  await edit(p.files['main.ino']);await run();
  await expect(page.getByAltText('Ispravljeni raspored')).toBeVisible({timeout:18000});
  const doc=await word('OP-12');
  assert(doc['word/media/slika-1.png'] && doc['word/media/slika-2.png']);
  assert.notDeepEqual(doc['word/media/slika-1.png'],doc['word/media/slika-2.png']);
  assert(strFromU8(doc['word/document.xml']).includes('BUS (14,40)'));
  await open('OP-11');
  const sd=JSON.parse(await readFile('.build/school-catalog/OP-11-micropython.json','utf8'));
  await edit(sd.files['main.py'].split('sd.writeblocks')[0]+
    'p = bytearray(512)\nk = bytearray(512)\nsd.readblocks(16383,p)\nsd.readblocks(16382,k)\nif p != uzorak:\n    sd.writeblocks(16383,uzorak)\n    sd.readblocks(16383,p)\n');
  await run();
  await expect(page.getByText('4/4 · Upiši i ponovno pročitaj', {exact:false})).toBeVisible({timeout:15000});
  await page.getByRole('button',{name:'Pokreni',exact:true}).click();
  await expect(page.getByText('4/4 · U novoj sesiji', {exact:false})).toBeVisible({timeout:15000});
  const log=strFromU8((await word('OP-11'))['word/document.xml']);
  await open('OP-10');
  const rtc=JSON.parse(await readFile('.build/school-catalog/OP-10-micropython.json','utf8'));
  await edit(rtc.files['main.py'].split('sat.set_datetime')[0]+
    'for year in (2023, 2024):\n    sat.set_datetime(year, 2, 28, 3, 23, 59, 58)\n    for i in range(4):\n        print(sat.datetime())\n        sleep_ms(1000)\n');
  await run();
  await expect(page.getByText('4/4 · Pročitaj prijelaz s 28. na 29.',{exact:false})).toBeVisible({timeout:15000});
  const times=strFromU8((await word('OP-10'))['word/document.xml']);
  for(const date of ['2023-02-28','2023-03-01','2024-02-28','2024-02-29'])assert(times.includes(date),date);
  for(const s of ['Prva sesija','Nova sesija','blok 16382','blok 16383','512 B'])assert(log.includes(s),s);
});
