import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { protocols, runPilot } from '../src/plc/pilot';
import { referenceProgram, referenceWires } from '../src/plc/exercises';
import { scanMs } from '../src/plc/runtime';
import { version } from '../package.json';

test('all eight independent reference runs match each published checkpoint, including physical loads and timer boundaries', () => {
  assert.deepEqual(
    protocols.map((p) => p.id),
    ['PLC02', 'PLC04', 'PLC05', 'PLC10'],
  );
  for (const p of protocols) {
    const lad = runPilot(p, 'LAD'),
      fbd = runPilot(p, 'FBD');
    assert.deepEqual(lad, fbd, p.id);
    for (const sequence of lad) {
      assert.equal(sequence.rows[0].cycle, 1);
      for (const row of sequence.rows) {
        assert.equal(row.expected.length, p.signals.length);
        assert.equal(row.ms, row.cycle * scanMs);
        assert(row.matches, p.id + ' ' + row.action);
      }
    }
  }
  const complete = runPilot(protocols[0], 'LAD');
  assert.deepEqual(complete[0].rows[5].values, [1, 1, 1, 1]);
  assert.deepEqual(complete[0].rows.at(-1)?.values, [0, 1, 0, 0]);
  assert.deepEqual(complete[1].rows.at(-1)?.values, [1, 1, 1, 0]);
  const timer = runPilot(protocols[1], 'LAD')[0].rows;
  assert.equal(timer[1].ms - timer[0].ms, 2900);
  assert.equal(timer[2].ms - timer[0].ms, 3000);
  assert.equal(timer[4].ms - timer[3].ms, 1900);
  assert.equal(timer[5].ms - timer[3].ms, 2000);
});

test('changes to a single source or the actual wiring are visible and do not change the reference expectations or the other language', () => {
  const clock = protocols[1],
    program = referenceProgram(clock.id);
  program.lad[0].preset = 2900;
  assert.equal(runPilot(clock, 'LAD', program)[0].rows.find((r) => !r.matches)?.ms, 3000);
  assert(runPilot(clock, 'FBD', program).every((s) => s.rows.every((r) => r.matches)));
  const relay = protocols[0];
  const bad = referenceWires(relay.id).filter((pair) => !pair.includes('H1-'));
  const sequence = runPilot(relay, 'FBD', referenceProgram(relay.id), bad)[0];
  assert.deepEqual(sequence.rows.find((r) => !r.matches)?.values, [1, 1, 1, 0]);
  assert.deepEqual(sequence.rows.find((r) => !r.matches)?.expected, [1, 1, 1, 1]);
});

test('both offline Word records include the release and reference results and reserve external observations for the teacher', () => {
  for (const language of ['LAD', 'FBD'] as const) {
    const files = unzipSync(readFileSync('public/pokusi/plc-r4/Zapisnik_PLC_R4_' + language + '.docx'));
    const doc = strFromU8(files['word/document.xml']);
    const links = strFromU8(files['word/_rels/document.xml.rels']);
    assert(doc.includes(version));
    assert(doc.includes('Ishod L4 čeka praktičnu provjeru'));
    assert.equal([...doc.matchAll(/w:type="page"/g)].length, 4);
    for (const p of protocols) {
      assert(links.includes('plc=' + p.id + '&amp;jezik=' + language + '&amp;pilot=1'));
    }
    const tables = [...doc.matchAll(/<w:tbl>.*?<\/w:tbl>/gs)].map((hit) => hit[0]);
    const sections = protocols.flatMap((p) => runPilot(p, language));
    assert.equal(tables.length, sections.length + 1);
    for (const [i, section] of sections.entries()) {
      const rows = [...tables[i].matchAll(/<w:tr>(.*?)<\/w:tr>/gs)].slice(1);
      assert.equal(rows.length, section.rows.length);
      for (const [k, row] of rows.entries()) {
        const cells = [...row[1].matchAll(/<w:t xml:space="preserve">(.*?)<\/w:t>/gs)].map((c) => c[1]);
        const checkpoint = section.rows[k];
        assert.deepEqual(cells, [
          checkpoint.action,
          String(checkpoint.ms),
          checkpoint.expected.join(' '),
          checkpoint.values.join(' '),
          '',
          '',
        ]);
      }
    }
  }
});
