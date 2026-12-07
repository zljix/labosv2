import {isWorkshop} from '../src/grade4/iot/definitions';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { independentProject } from '../src/putanje/webExample';
import type { WebResult } from '../src/grade4/web-check';
import type { Draft, RequestData } from '../src/grade4/drafts';

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8, strToU8 } from 'fflate';
import 'fake-indexeddb/auto';
import { fourthYear, simulatorYear, thirdYear, parts } from '../src/putanje/plan';
import { createPractice, readPractice } from '../src/lessons/collectionSimulation';
import { parseProject } from '../src/project/model';
import { fresh, importDraft, jsonDraft, previousProjectUnit, transferProject } from '../src/grade4/drafts';
import { pathUnit } from '../src/grade4/catalog';
import { readAttachments } from '../src/putanje/physical';
import { report } from '../src/grade4/report';
import { keepStart, seal, versions, savedVersion } from '../src/putanje/archive';
import { nativeIds } from '../src/dvosati/native';

test('Four paths preserve annual hours and each dated position has its own runnable lesson or station', () => {
  for (const t of ['iot', 'us'] as const) {
    const rows = thirdYear(t);
    assert.deepEqual(
      rows.map((l) => l[t]),
      Array.from({ length: 38 }, (_, i) => i + 1),
    );
    assert.equal(new Set(rows.map((l) => l.id)).size, 38);
    const kinds = rows.flatMap((l) => [l.firstKind, l.secondKind]);
    assert.deepEqual(
      ['V', 'R', 'P'].map((k) => kinds.filter((v) => v === k).length),
      [1, 57, 18],
    );
  }
  for (const p of ['iot2', 'us2'] as const) {
    const rows = fourthYear(p),
      n = p === 'iot2' ? 84 : 78;
    assert.deepEqual(
      [...new Set(rows.map((r) => r[p]))],
      Array.from({ length: n }, (_, i) => i + 1),
    );
    const reused = rows.filter((r,i) => i>0 && rows[i-1][p]===r[p]);
    const activeAt = new Set(rows.filter(r=>r.kind!=='postaja').map(r=>r[p]));
    assert.equal(reused.length, p==='iot2'?27:16);
    assert.ok(reused.every(r=>r.kind==='postaja' && activeAt.has(r[p])));
    assert.equal(rows.filter((r) => r.kind === 'postaja').length, p === 'iot2' ? 27 : 36);
    for (const l of rows) {
      if (l.kind === 'plc') continue;
      const u = pathUnit(p, l.id)!,
        d = fresh(p, l.id);
      assert.equal(d.unit, l.id);
      assert.ok(u.task && u.proof);
      if (l.kind === 'postaja') assert.equal(u.sim, 0);
      else if (l.first.startsWith('I')) assert.ok(d.api && d.model && d.orm);
      else if (!['Z5', 'U9'].includes(l.first)) assert.ok(d.source, l.id);
    }
  }
  assert(!pathUnit('us2', 'I6.1'));
  assert(!pathUnit('iot2', 'Š-PLC.1'));
});
test('Active fourth-year paths preserve every virtual dvosat and renumber without physical work',()=>{
  const counts={iot2:84,us2:58};
  for(const path of ['iot2','us2'] as const){
    const active=simulatorYear(path),original=fourthYear(path);
    assert.equal(active.length,counts[path]);
    assert.deepEqual(active.map(l=>l.id),original.filter(l=>l.kind!=='postaja').map(l=>l.id));
    assert.deepEqual(active.map(l=>l[path]),Array.from({length:counts[path]},(_,i)=>i+1));
    assert(active.every(l=>l.kind!=='postaja'&&!l.id.startsWith('Š-')));
  }
});
test('Every grade-three non-pilot component starts in both languages and keeps its worksheet identity', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (arg) =>
    new Response(
      readFileSync(
        'public/' +
          String(arg)
            .replace(/^\/app\/[^/]+\//, '')
            .replace(/^\//, ''),
      ),
    );
  try {
    for (const t of ['iot', 'us'] as const)
      for (const l of thirdYear(t)) {
        if (nativeIds.some((k) => k === l.id)) continue;
        for (const r of parts(t, l))
          for (const edition of ['MicroPython', 'Arduino'] as const) {
            const key = { ...r, yearId: l.id, yearTrack: t, edition },
              p = parseProject(await createPractice(key));
            assert.equal(readPractice(p)?.yearId, l.id);
            assert.equal(readPractice(p)?.exercise, r.exercise);
            assert.equal(readPractice(p)?.yearTrack, t);
            assert.ok(p.files[p.entryFile].trim());
          }
      }
  } finally {
    globalThis.fetch = original;
  }
});
test('IoT projects continue across each numbered exercise including I5.3 to I6.1, with separate results', () => {
  const list = fourthYear('iot2').filter((r) => r.kind === 'simulator' && r.first.startsWith('I') && !isWorkshop(r.id));
  for (const [i, l] of list.entries()) assert.equal(previousProjectUnit('iot2', l.id), list[i - 1]?.id);
  const old = fresh('iot2', 'I5.3'),
    next = fresh('iot2', 'I6.1');
  old.note = 'Stari zaključak';
  old.orm = 'moj program';
  old.bytes = new Uint8Array([5, 12, 22]);
  const moved = transferProject(next, old);
  assert.equal(moved.note, '');
  assert.equal(moved.orm, 'moj program');
  assert.deepEqual(moved.bytes, old.bytes);
  assert.notEqual(moved.bytes, old.bytes);
});
test('The local hand-in freezes initial files and each revision, preserves attachments, and isolates paths', async () => {
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/28f/' }, configurable: true });
  const scope = 'us2/Š-Z1.1',
    name = 'Š-Z1.1.json',
    d = fresh('us2', 'Š-Z1.1'),
    u = pathUnit('us2', d.unit)!;
  d.attachments = readAttachments([{ name: 'mjerenje.csv', data: btoa('t;v\n1;2') }]);
  d.note = 'Prva izvedba';
  assert.deepEqual(importDraft(jsonDraft(d), 'us2', d.unit).attachments, d.attachments);
  assert.throws(() => readAttachments([{ name: '../test', data: 'YQ==' }]));
  const original = strToU8(jsonDraft(fresh('us2', d.unit)));
  await keepStart(scope, name, original);
  await keepStart(scope, name, strToU8('drugi start'));
  async function save() {
    await seal(scope, { [name]: strToU8(jsonDraft(d)), 'Zapisnik.docx': report(d, u) }, [name], u.title);
  }
  await save();
  d.note = 'Druga izvedba';
  await save();
  const v = await versions(scope);
  assert.equal(v.length, 2);
  for (const [i, r] of v.entries()) {
    const z = unzipSync(await savedVersion(scope, r.key));
    assert.deepEqual(z['pocetno/' + name], original);
    assert.equal(JSON.parse(strFromU8(z['predaja/' + name])).note, i ? 'Prva izvedba' : 'Druga izvedba');
  }
  await assert.rejects(savedVersion('iot2/Š-Z1.1', v[0].key));
  await assert.rejects(seal(scope, {}, [name], u.title));
});
test('Independent examples open with two real SQLite rows throughout I1 to I14 and preserve the migration and HTTP steps', async () => {
  const bundle = await build({
    entryPoints: ['src/grade4/web-engine.js'],
    bundle: true,
    format: 'iife',
    globalName: 'engine',
    platform: 'browser',
    write: false,
    external: ['fs', 'path', 'crypto'],
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const context = {
    URL,
    Uint8Array,
    TextEncoder,
    TextDecoder,
    console,
    setTimeout,
    clearTimeout,
    performance,
    crypto: globalThis.crypto,
  };
  const execute = runInNewContext(bundle.outputFiles[0].text + '\nengine.executeWeb', context) as (
    job: object,
  ) => Promise<WebResult>;
  const run = (d: Draft, mode: string, request?: RequestData) =>
    execute({ model: d.model, api: d.api, orm: d.orm, bytes: d.bytes, mode, request });
  for (const l of fourthYear('iot2').filter((l) => l.kind === 'simulator' && /^I\d/.test(l.id))) {
    const d = await independentProject(l.id, run);
    const result = await run(d, 'inspect');
    assert.equal(result.tables.mjerenja.rows.length, 2, l.id);
    assert.equal(result.tables.uredaji.rows.length, 2, l.id);
    assert.equal(result.migration.length > 0, l.id === 'I4.2', l.id);
    if (l.id === 'I4.2') {
      const migrated = await run(d, 'migrate');
      assert.equal(migrated.tables.mjerenja.rows.length, 2);
      assert(migrated.tables.uredaji.columns.some((c) => c.name === 'lokacija'));
    }
    if (['I9.2', 'I9.3'].includes(l.id)) {
      const sample = await run(d, 'request', {
        metoda: 'POST',
        putanja: '/vlaga',
        tekst: JSON.stringify({ uredaj: 'P1', vrijednost: 60, jedinica: '%', vrijeme: 3000 }),
      });
      assert.equal(sample.response?.status, 201);
      d.bytes = sample.bytes;
      const read = await run(d, 'request', { metoda: 'GET', putanja: '/vlaga', tekst: '' });
      assert.equal(read.response?.status, l.id === 'I9.3' ? 200 : 404);
    }
  }
});
