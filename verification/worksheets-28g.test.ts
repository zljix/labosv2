import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { projects, findProjects } from '../src/lessons/catalogProjects';
import {
  worksheets,
  starterCodes,
  stages,
  worksheetFor,
  starterFile,
  previousStarter,
} from '../src/radni-listovi/catalog';

test('All 116 worksheets follow the real catalog and open the same 90-minute Word plan', () => {
  const rows = Object.entries(worksheets),
    codes = new Set(rows.map(([, r]) => r.code));
  assert.equal(rows.length, 116);
  assert.equal(codes.size, 116);
  const starters = projects.filter((p) => ['examples', 'core'].includes(p.group));
  assert.equal(starters.length, 87);
  assert.deepEqual(starters.map((p) => p.key).sort(), Object.keys(starterCodes).sort());
  assert.equal(previousStarter('basic-pwm'), 'example/pwm');
  assert.equal(previousStarter('s3-tmClock'), 'example/tmClock');
  assert.equal(previousStarter('frame'), 'core/frame');
  assert.equal(previousStarter('lesson-button'), undefined);
  const pack = unzipSync(readFileSync('public/pokusi/Radni_listovi_90_min.zip'));
  assert.equal(Object.keys(pack).length, 117);
  assert.equal(strFromU8(pack['Pocetni_programi.csv']).split('\r\n').length, 88);
  for (const [key, r] of rows) {
    assert(
      findProjects(r.code, 'all', 'all').some((p) => p.key === key),
      key,
    );
    const name = Object.keys(pack).find((n) => n.endsWith('/' + r.code + '.docx'))!;
    const word = strFromU8(unzipSync(pack[name])['word/document.xml']);
    assert(word.includes('<w:tbl>') && word.includes(r.code + ' · ') && word.includes('90 min'), key);
    let last = 0;
    for (const [label, body] of stages(r)) {
      const [, a, b] = /^(\d+)–(\d+) min/.exec(label)!;
      assert.equal(+a, last);
      assert(+b > +a);
      last = +b;
      assert(body?.trim());
      assert(word.includes(label));
    }
    assert.equal(last, 90);
  }
  for (const s of starters) assert.equal(worksheetFor(s.key)?.code, starterCodes[s.key]);
});
test('School assignments share worksheet codes and all 45 optional starters have matching executable sources', () => {
  const catalog = JSON.parse(readFileSync('.build/school-catalog/catalog.json', 'utf8'));
  const rows = catalog.entries.filter((e: any) =>
    ['izborni', 'introductory', 'urs', 'urs-lv', 'plc-r4'].includes(e.set),
  );
  assert.equal(new Set(rows.map((e: any) => e.code)).size, 116);
  for (const e of rows) {
    const key =
      e.set === 'izborni'
        ? e.variantId
        : e.set === 'urs'
          ? 'guided/' + e.key
          : e.set === 'urs-lv'
            ? 'lab/' + e.lessonId
            : e.key;
    assert.equal(e.code, worksheetFor(key)!.code);
    assert.equal(e.minutes, 90);
    if (e.set === 'izborni')
      for (const [target, file] of Object.entries(e.templates)) {
        const p = JSON.parse(readFileSync('.build/school-catalog/' + file, 'utf8'));
        assert(p.files[p.entryFile].trim());
        assert.equal(p.files[starterFile], key);
        assert.equal(e.gradingSupport[target].status, ['OP-14','OP-15','OP-16','OP-17'].includes(e.code) ? 'supported' : 'unsupported');
      }
  }
});
