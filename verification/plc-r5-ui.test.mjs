import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const require=createRequire(import.meta.url);
const { chromium }=require('../prototypes/avr-offline/ci/node_modules/playwright');
const { expect }=require('../prototypes/avr-offline/ci/node_modules/playwright/test');

// The local launcher deliberately rejects builds mounted at a Pages subpath.
// Serve that build under the actual prefix, without rewriting the service worker or the manifest.
async function serveBuild(t) {
  const dist = resolve('dist');
  const {base} = JSON.parse(await readFile(resolve(dist, 'offline-package.json'), 'utf8'));
  if (base === '/') {
    const child = spawn(process.execPath, ['start-local.mjs'], {env:{...process.env, LAB_LOCAL_PORT:'0'}});
    t.after(() => child.kill());
    let reason = '';
    child.stderr.on('data', chunk => { reason += chunk; });
    const [startup] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'close').then(([code]) => { throw Error('start-local ('+code+'): '+reason); }),
    ]);
    const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(String(startup))[0];
    return {url, stop:async () => { const stopped = once(child, 'exit'); child.kill(); await stopped; }};
  }
  assert.match(base, /^\/(?:[A-Za-z0-9_-]+\/)+$/);
  const types = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
    '.json':'application/json', '.wasm':'application/wasm', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json'};
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      if (!path.startsWith(base)) return res.writeHead(404).end();
      const file = resolve(dist, path.slice(base.length) || 'index.html');
      if (!file.startsWith(dist+sep)) return res.writeHead(403).end();
      const data = await readFile(file);
      res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  const stop = async () => {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
  t.after(stop);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {url:'http://127.0.0.1:'+server.address().port+base, stop};
}

test('legacy R5 link runs only R4; old R5 JSON is export-only, including offline', {timeout:150000},async t=>{
  const {url,stop}=await serveBuild(t);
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

  await stop();
  await assert.rejects(fetch(url));
  await page.goto(address);
  await expect(page.getByRole('heading',{name:'Arhiva prethodnog rada'})).toBeVisible();
  await expect(page.locator('.plc-r5-preview')).toHaveCount(0);
  await page.getByRole('link',{name:'Otvori redovnu vježbu R4'}).click();
  await expect(page.locator('.plc-app')).toBeVisible();
});
