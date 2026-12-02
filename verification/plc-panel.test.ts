import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-expect-error jsdom is a test-only dependency without bundled TypeScript declarations.
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';
import { planFor } from '../src/plc/lessonPlan';
import { course, diagnostics } from '../src/plc/course';
import { electrical, jacks, validateWires, type Controls, type Wire } from '../src/plc/panel';
import { compile, newBlock } from '../src/plc/program';
import { referenceProgram, referenceWires } from '../src/plc/exercises';
import { blankProject, parsePlcProject, readProjectText } from '../src/plc/project';
import { loadDraft, saveDraft } from '../src/plc/drafts';
import { grade } from '../src/plc/check';
import { replay } from '../src/plc/runtime';
import { traceCsv } from '../src/plc/evidence';
import { tdeLines } from '../src/plc/Tde';

test('all ten lessons have one 90-minute plan with progressively fewer numbered activities', () => {
  const counts = [4, 4, 3, 3, 3, 3, 2, 2, 2, 1];
  assert.equal(course.length, counts.length);
  for (const [index, lesson] of course.entries()) {
    const plan = planFor(lesson.id);
    const number = index + 1;
    assert.equal(plan.number, number);
    assert.equal(plan.minutes, 90);
    assert.equal(plan.parts.length, counts[index]);
    for (const [partIndex, part] of plan.parts.entries()) {
      assert.equal(part.label, counts[index] === 1 ? String(number) : number + '.' + (partIndex + 1));
      assert.ok(Number.isInteger(part.minutes) && part.minutes > 0);
      assert.ok(part.title && part.activity && part.evidence);
    }
  }
});

test('the packing starter needs its four load cables and three control decisions in either language', () => {
  const decisions = ['M6', 'Q1', 'Q2'];
  for (const language of ['LAD', 'FBD'] as const) {
    const p = blankProject('PLC10', language);
    assert.deepEqual(parsePlcProject(p), p);
    assert.throws(() => compile(p.program, language));
    const reference = referenceProgram('PLC10');
    const missing = referenceWires('PLC10').filter((wire) => !p.wires.some(([a, b]) => a === wire[0] && b === wire[1]));
    assert.deepEqual(missing.map(([a, b]) => a + '→' + b), ['Q1.2→H1+', 'Q2.2→H2+', 'Q3.2→H3+', 'Q4.2→BZ+']);
    assert.deepEqual(p.program.lad.filter((r) => r.groups.length === 0).map((r) => r.target), decisions);
    assert.deepEqual(p.program.fbd.filter((b) => b.inputs.includes(null)).map((b) => b.tag), decisions);
    p.wires.push(...missing);
    for (const rung of p.program.lad.filter((r) => r.groups.length === 0))
      rung.groups = reference.lad.find((r) => r.id === rung.id)!.groups;
    for (const block of p.program.fbd.filter((b) => b.inputs.includes(null)))
      block.inputs = reference.fbd.find((b) => b.id === block.id)!.inputs;
    const fault = diagnostics.PLC10;
    p.prediction = { output: fault.expected[0], lamp: fault.expected[1], terminal: fault.terminal };
    assert.equal(grade(p).score, 10);
  }
});

test('R4 has 76 different sockets and terminals at their original drawing centres', () => {
  const svg = new JSDOM(readFileSync('src/plc/panel-r4.svg', 'utf8'), { contentType: 'image/svg+xml' }).window
    .document;
  assert.equal(jacks.length, 76);
  assert.equal(new Set(jacks.map((j) => j.tag)).size, 76);
  assert.equal(new Set(jacks.map((j) => j.terminal)).size, 76);
  for (const jack of jacks)
    assert.ok(svg.querySelector('circle[cx="' + jack.x + '"][cy="' + jack.y + '"]'), jack.tag);
  assert.throws(() => validateWires([['L1', 'I9']]));
  assert.throws(() =>
    validateWires([
      ['L1', 'I1'],
      ['I1', 'L1'],
    ]),
  );
});

const e06 = referenceWires('PLC02');
const sequence: Controls[] = [
  { power: true },
  { power: true, START: true },
  { power: true },
  { power: true, STOP: true },
  { power: true, STOP: true, START: true },
  { power: true, START: true },
];
const journal = (states: Controls[]) => states.map((controls) => ({ controls, cycles: 1 }));
test('packing preserves separate normal and interrupted runs for both the Word and school snapshot', () => {
  const p = blankProject('PLC10', 'FBD');
  p.program = referenceProgram('PLC10');
  p.wires = referenceWires('PLC10');
  const box: Controls = { power: true, SW1: true, LS: true };
  const start = [{ controls: box, cycles: 21 }, ...journal([{ ...box, START: true }, box])];
  p.series = {
    normal: [
      ...start,
      ...journal([{ ...box, B1: true }, box, { ...box, B1: true }, box, { ...box, B1: true }, box]),
    ],
    interrupted: [...start, ...journal([{ ...box, B1: true }, box, { ...box, LS: false }])],
  };
  const copy = readProjectText(JSON.stringify(p)),
    code = compile(copy.program, copy.language);
  const good = replay(code, copy.wires, copy.series!.normal!).scan,
    stop = replay(code, copy.wires, copy.series!.interrupted!).scan;
  assert.deepEqual([good.image.count, good.image.bits.Q1, good.panel.loads.H2], [3, false, true]);
  assert.deepEqual([stop.image.count, stop.image.bits.Q1, stop.panel.loads.BZ], [1, false, true]);
  assert.throws(() => parsePlcProject({ ...p, exercise: 'PLC02' }));
});
for (const language of ['LAD', 'FBD'] as const) {
  test(
    'E-06 ' + language + ' reproduces the six panel states, both release orders and an open H1 return',
    () => {
      const code = compile(referenceProgram('PLC02'), language);
      const run = (states: Controls[], wires = e06) => replay(code, wires, journal(states)).trace;
      const rows = run(sequence);
      assert.deepEqual(
        rows.map((r) => [r.inputs.I1, r.inputs.I2, r.outputs.Q1, r.loads.H1].map(Number).join('')),
        ['0100', '1111', '0111', '0000', '1000', '1111'],
      );
      assert.equal(
        run([...sequence.slice(0, 5), { power: true, STOP: true }, { power: true }]).at(-1)!.outputs.Q1,
        false,
      );
      const broken = run(
        sequence,
        e06.filter((w) => !w.includes('H1-')),
      );
      assert.deepEqual(
        broken.map((r) => r.outputs.Q1),
        rows.map((r) => r.outputs.Q1),
      );
      assert.ok(broken.every((r) => !r.loads.H1));
      const csv = traceCsv(rows);
      assert.equal(csv.trim().split('\r\n').length, 7);
      assert.ok(csv.includes('"Q1"') && csv.includes('"H1"'));
    },
  );
  for (const { id } of course)
    test(id + ' ' + language + ' earns ten points and runs the combined scenarios', () => {
      const p = blankProject(id, language);
      const question = diagnostics[id];
      p.wires = referenceWires(id);
      p.program = referenceProgram(id);
      p.prediction = { output: question.expected[0], lamp: question.expected[1], terminal: question.terminal };
      const report = grade(p);
      assert.equal(report.score, 10, JSON.stringify(report.points.filter((x) => !x.passed)));
      assert.equal(report.combined.length, 5);
      assert.ok(
        report.combined.every((x) => x.passed),
        JSON.stringify(report.combined.filter((x) => !x.passed)),
      );
    });
}

test('electrically equivalent returns and live sockets earn the same points, while wiring and logic faults lose independent points', () => {
  const p = blankProject('PLC02');
  p.program = referenceProgram('PLC02');
  p.wires = e06.map((w) => w.map((tag) => (tag === 'L15' ? 'L3' : tag === 'M7' ? 'M4' : tag)) as Wire);
  let result = grade(p);
  assert.equal(result.score, 8);
  p.wires = p.wires.filter((w) => !w.includes('H1-'));
  result = grade(p);
  assert.equal(result.score, 7);
  assert.equal(result.points[2].passed, false);
  assert.equal(result.combined[0].passed, false);
  assert.match(result.combined[0].detail, /Ciklus 2.*H1.*1.*0/);
  assert.ok(result.points.slice(3, 8).every((c) => c.passed));
  p.wires = e06;
  p.program.lad[0].groups[1].pop();
  result = grade(p);
  assert.ok(result.points.slice(0, 3).every((c) => c.passed));
  assert.equal(result.points[4].passed, false);
  const first = blankProject('PLC01');
  first.wires = referenceWires('PLC01').filter((w) => !w.includes('H1-'));
  assert.deepEqual(
    grade(first)
      .points.slice(0, 3)
      .map((c) => c.passed),
    [true, true, false],
  );
});

test('logic detects interrupted LAD rungs, required FBD inputs and circular feedback', () => {
  const p = blankProject('PLC02', 'FBD');
  p.program.lad[0].groups = [];
  assert.throws(() => compile(p.program, 'LAD'), /prekinutu/);
  assert.throws(() => compile(p.program, 'FBD'), /spoji/);
  assert.doesNotThrow(() => parsePlcProject(p));
  p.events = journal(sequence);
  assert.throws(() => parsePlcProject(p), /spoji/);
  const a = newBlock('a', 'NOT'),
    b = newBlock('b', 'NOT');
  a.inputs = ['b'];
  b.inputs = ['a'];
  assert.throws(() => compile({ lad: [], fbd: [a, b] }, 'FBD'), /Kružna/);
});

test('operating power, dry contacts, PNP, both relay paths and latched faults follow wiring', () => {
  const p = { power: true },
    on = { Q1: true };
  const coils: Wire[] = [
    ['L1', 'R2-A1'],
    ['R2-A2', 'M1'],
    ['L2', 'R2-11'],
    ['R2-14', 'I1'],
    ['R2-12', 'I2'],
  ];
  let panel = electrical(coils, p, {});
  assert.deepEqual([panel.relays[1], panel.inputs.I1, panel.inputs.I2], [true, true, false]);
  panel = electrical(coils.slice(1), p, {});
  assert.deepEqual([panel.relays[1], panel.inputs.I1, panel.inputs.I2], [false, false, true]);
  const sensor = referenceWires('PLC07');
  assert.equal(electrical(sensor, { ...p, B1: true }, {}).inputs.I1, true);
  assert.equal(
    electrical(
      sensor.filter((w) => !w.includes('B1-')),
      { ...p, B1: true },
      {},
    ).inputs.I1,
    false,
  );
  const trip = electrical([...e06, ['L2', 'M4']], p, on);
  assert.match(trip.fault, /Kratki/);
  assert.equal(trip.loads.H1, false);
  assert.equal(electrical(e06, p, on, trip, trip.fault).loads.H1, false);
  const off = electrical(e06, { power: false }, on, trip, trip.fault);
  assert.equal(off.fault, '');
  assert.equal(electrical(e06, p, on, off, off.fault).loads.H1, true);
  const oscillating: Wire[] = [
    ['L1', 'R1-11'],
    ['R1-12', 'R1-A1'],
    ['R1-A2', 'M1'],
  ];
  assert.match(electrical(oscillating, p, {}).fault, /Nestabilan/);
});

test('native drafts and JSON preserve both source diagrams, coordinates, replay and revision conflicts', async () => {
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: new URL('https://example.test/labosv2/'),
  });
  const p = blankProject('PLC02', 'FBD');
  p.wires = e06;
  p.program = referenceProgram('PLC02');
  p.program.fbd[0].x += 37;
  p.program.lad[0].groups[1][0].negated = true;
  p.events = journal(sequence);
  const copy = readProjectText(JSON.stringify(p));
  assert.deepEqual(copy, p);
  const results = await Promise.allSettled([saveDraft('test/PLC02', p, 0), saveDraft('test/PLC02', p, 0)]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.deepEqual((await loadDraft('test/PLC02'))?.project, p);
  assert.equal(await loadDraft('test/PLC01'), undefined);
  const r = replay(compile(copy.program, copy.language), copy.wires, copy.events);
  assert.equal(r.scan.index, 6);
  assert.equal(r.trace.at(-1)?.loads.H1, true);
  assert.throws(() => readProjectText(' '.repeat(524289)), /KiB/);
});

test('TDE keeps program messages in six rows of twenty cells across all three views', () => {
  const frame = { messages: ['Pogon spreman za rad u paru', '12345678901234567890Ž', 'Četvrta\nPeta', 'Višak'], time: 0, count: 0, controls: { power: true } };
  assert.deepEqual(tdeLines({ ...frame, controls: { power: false } }), []);
  assert.deepEqual(tdeLines({ ...frame, controls: { power: false }, messages: [] }), []);
  assert.deepEqual(tdeLines(frame), ['Pogon spreman za rad', 'u paru', '12345678901234567890', 'Ž', 'Četvrta', 'Peta']);
  assert.deepEqual(tdeLines({ ...frame, messages: [] }), ['', '', '', '', '', '']);
});
