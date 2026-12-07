import { diagnostics, type ExerciseId } from './course';
import { referenceWires } from './exercises';
import { devices, electrical, lamps, outputs, type Controls, type Wire } from './panel';
import { compile, type Instruction } from './program';
import { initialScan, step, type Scan } from './runtime';
import type { Project } from './project';

type Expected = Record<string, boolean | number | string>;
interface CheckStep {
  set: Partial<Controls>;
  expect: Expected;
  cycles: number;
}
interface Scenario {
  name: string;
  steps: CheckStep[];
}
export interface Point {
  label: string;
  passed: boolean;
  detail: string;
}
const at = (set: Partial<Controls>, expect: Expected = {}, cycles = 1): CheckStep => ({ set, expect, cycles });
const test = (name: string, ...steps: CheckStep[]): Scenario => ({ name, steps });
const press = (name: 'S1' | 'B1', n: number): CheckStep[] =>
  Array.from({ length: n }, () => [at({ [name]: true }), at({ [name]: false })]).flat();
const startBox = [at({ SW1: true, LS: true }, {}, 21), at({ START: true }, { Q1: true }), at({ START: false })];
const alarmBox = [
  ...startBox,
  at({ B1: true }),
  at({ B1: false }),
  at({ LS: false }, { Q1: false, Q3: true, Q4: true }),
];
export function scenarios(id: ExerciseId): Scenario[] {
  switch (id) {
    case 'PLC01':
    case 'PLC08':
      return [
        test('Pritisak uključuje Q1', at({ START: true }, { Q1: true })),
        test('Otpuštanje gasi Q1', at({ START: true }, { Q1: true }), at({ START: false }, { Q1: false })),
        test('Zadržavanje START-a', at({ START: true }, { Q1: true }, 8)),
        test(
          'Drugi pritisak',
          at({ START: true }),
          at({ START: false }, { Q1: false }),
          at({ START: true }, { Q1: true }),
        ),
        test('Gubitak napajanja ulaza', at({ START: true }, { Q1: true }), at({ power: false }, { Q1: false })),
      ];
    case 'PLC02':
      return [
        test('START uključuje', at({}, { Q1: false }), at({ START: true }, { Q1: true })),
        test('Samodržanje nakon otpuštanja', at({ START: true }), at({ START: false }, { Q1: true }, 4)),
        test(
          'STOP prekida rad',
          at({ START: true }),
          at({ START: false }, { Q1: true }),
          at({ STOP: true }, { Q1: false }),
        ),
        test(
          'STOP ima prednost',
          at({ START: true }, { Q1: true }),
          at({ STOP: true }, { Q1: false }),
          at({ STOP: false }, { Q1: true }),
        ),
        test(
          'Oba tipkala otpuštena nakon zaustavljanja',
          at({ START: true }, { Q1: true }),
          at({ START: false }),
          at({ STOP: true }, { Q1: false }),
          at({ START: true }, { Q1: false }),
          at({ START: false }, { Q1: false }),
          at({ STOP: false }, { Q1: false }),
        ),
      ];
    case 'PLC03':
      return [
        ...[0, 1, 2, 3].map((pair) => {
          const a = !!(pair & 2),
            b = !!(pair & 1);
          return test(
            'Ulazi ' + Number(a) + Number(b),
            at({ S1: a, S2: b }, { Q1: a && b, Q2: a || b, Q3: !a }),
          );
        }),
        test(
          'Promjena već aktivnog uvjeta',
          at({ S1: true, S2: true }, { Q1: true }),
          at({ S1: false }, { Q1: false, Q2: true, Q3: true }),
        ),
      ];
    case 'PLC04':
      return [
        test('TON neposredno prije i na pragu', at({ S1: true }, { Q1: false }, 30), at({}, { Q1: true })),
        test(
          'Prekid prije isteka',
          at({ S1: true }, {}, 25),
          at({ S1: false }, { Q1: false }),
          at({ S1: true }, { Q1: false }, 10),
          at({}, { Q1: true }, 21),
        ),
        test('TOF odmah uključuje', at({ S1: true }, { Q2: true })),
        test(
          'TOF traje točno 2 s',
          at({ S1: true }, { Q2: true }),
          at({ S1: false }, { Q2: true }, 20),
          at({}, { Q2: false }),
        ),
        test(
          'Ponovni uvjet prekida odgodu isključenja',
          at({ S1: true }),
          at({ S1: false }, {}, 19),
          at({ S1: true }, { Q2: true }, 4),
          at({ S1: false }, { Q2: true }, 20),
          at({}, { Q2: false }),
        ),
      ];
    case 'PLC05':
    case 'PLC07': {
      const d = id === 'PLC05' ? 'S1' : 'B1',
        reset = id === 'PLC05' ? 'S2' : 'S1',
        q = id === 'PLC05' ? 'Q1' : 'Q2';
      return [
        test('Prvi događaj i zadržavanje', at({ [d]: true }, { count: 1, [q]: false }, 8)),
        test('Drugi događaj', ...press(d, 1), at({ [d]: true }, { count: 2, [q]: false })),
        test('Prag od tri', ...press(d, 2), at({ [d]: true }, { count: 3, [q]: true })),
        test(
          'Reset i novi niz',
          ...press(d, 3),
          at({ [reset]: true }, { count: 0, [q]: false }),
          at({ [reset]: false, [d]: true }, { count: 1 }),
        ),
        id === 'PLC07'
          ? test('Prisutnost prati metu', at({ B1: true }, { Q1: true }), at({ B1: false }, { Q1: false }))
          : test(
              'Reset ima prednost nad impulsom',
              at({ S1: true, S2: true }, { count: 0, Q1: false }),
              at({ S2: false }, { count: 0 }),
              at({ S1: false }),
              at({ S1: true }, { count: 1 }),
            ),
      ];
    }
    case 'PLC06':
      return [
        test('Tipkalo bez dozvole', at({ S1: true, LS: true }, { Q1: true }), at({ LS: false }, { Q1: false })),
        test('Sama dozvola', at({ S1: true, LS: true }, { Q1: true }), at({ S1: false }, { Q1: false })),
        test('Dozvola i zahtjev', at({ LS: true, S1: true }, { Q1: true })),
        test(
          'Ponovna dozvola',
          at({ S1: true }),
          at({ LS: true }, { Q1: true }),
          at({ LS: false }, { Q1: false }),
          at({ LS: true }, { Q1: true }),
        ),
        test(
          'Prekid radne grane',
          at({ S1: true, LS: true }, { Q1: true }),
          at({ power: false }, { Q1: false }),
        ),
      ];
    case 'PLC09':
      return [
        test('Pokretanje s TDE-a', at({ F1: true }, { Q1: true }), at({ F1: false }, { Q1: true })),
        test('Fizički STOP nadjačava TDE', at({ F1: true }, { Q1: true }), at({ STOP: true }, { Q1: false })),
        test('Poruka o radu prikazuje broj', at({ START: true }), at({ B1: true }, { count: 1, text: '1' }, 2)),
        test(
          'Promjena poruke pri zaustavljanju',
          at({ START: true }),
          at({ START: false }, { activeText: true }, 2),
          at({ STOP: true }, { Q1: false, changedText: true }, 2),
        ),
        test(
          'F2 zaustavlja i poništava',
          at({ F1: true, B1: true }),
          at({ F1: false }, { Q1: true, count: 1 }),
          at({ F2: true }, { Q1: false, count: 0 }),
        ),
      ];
    case 'PLC10':
      return [
        test(
          'Kutija mora biti prisutna 2 s i traži novi START',
          at({ LS: true, SW1: true }),
          at({ START: true }, { Q1: false }, 21),
          at({ START: false }),
          at({ START: true }, { Q1: true }),
        ),
        test(
          'Tri nova predmeta završavaju seriju',
          ...startBox,
          at({ B1: true }, { count: 1, Q1: true }, 4),
          at({ B1: false }),
          ...press('B1', 1),
          at({ B1: true }, { count: 3, Q1: false, Q2: true }, 2),
        ),
        test(
          'Gubitak kutije i zadržavanje prekida',
          ...alarmBox,
          at({ LS: true }, { Q1: false, Q3: true, count: 1 }, 24),
        ),
        test(
          'Potvrda, nova serija i novi START',
          ...alarmBox,
          at({ F1: true }, { Q4: false, Q3: true }),
          at({ F1: false, F2: true, LS: true }, { Q1: false, count: 0 }),
          at({ F2: false }, { Q1: false }, 21),
          at({ START: true }, { Q1: true }),
        ),
        test(
          'Ručni način po novom pritisku',
          ...startBox,
          at({ SW1: false }, { Q1: false }),
          at({ S1: true }, { Q1: true }),
          at({}, { Q1: false }, 2),
          at({ S1: false }),
          at({ S1: true }, { Q1: true }),
        ),
      ];
  }
}
function observed(scan: Scan, key: string): boolean | number | string {
  if (key === 'count') return scan.image.count;
  if (key === 'text') return scan.image.messages.join(' · ');
  return !!(scan.image.bits[key] ?? scan.sampled[key] ?? scan.panel.loads[key]);
}
const display = (value: boolean | number | string) =>
  typeof value === 'boolean' ? String(Number(value)) : String(value);
export function runScenario(code: Instruction[], wires: Wire[], scenario: Scenario, checkLoads = false): Point {
  let scan = initialScan(),
    controls: Controls = { power: true },
    lastMessage = '';
  for (const entry of scenario.steps) {
    controls = { ...controls, ...entry.set };
    for (let n = 0; n < entry.cycles; n++) scan = step(scan, code, wires, controls);
    const expected = { ...entry.expect };
    if (checkLoads) {
      for (const [i, output] of outputs.entries()) {
        if (output in expected) expected[lamps[i]] = expected[output];
      }
      if (scan.trip)
        return { label: scenario.name, passed: false, detail: 'Ciklus ' + scan.index + ' · ' + scan.trip };
    }
    for (const [key, want] of Object.entries(expected)) {
      const msg = scan.image.messages.join(' · ');
      const actual =
        key === 'activeText'
          ? !!msg
          : key === 'changedText'
            ? !!msg && msg !== lastMessage
            : observed(scan, key);
      if (key === 'text' ? !(actual as string).includes(String(want)) : actual !== want)
        return {
          label: scenario.name,
          passed: false,
          detail:
            'Ciklus ' +
            scan.index +
            ' (' +
            scan.time +
            ' ms), ' +
            key +
            ' · očekivano ' +
            display(want) +
            ', opaženo ' +
            display(actual) +
            '.',
        };
    }
    lastMessage = scan.image.messages.join(' · ');
  }
  return { label: scenario.name, passed: true, detail: 'Očekivano stanje u svim zadanim koracima.' };
}
const inputMap: Record<ExerciseId, string[][]> = {
  PLC01: [['I1'], ['H1+']],
  PLC02: [['I1'], ['I2']],
  PLC03: [['I1'], ['I2']],
  PLC04: [['I1'], ['H2']],
  PLC05: [['I1'], ['I2']],
  PLC06: [['I1', 'I2'], ['I3']],
  PLC07: [['I1'], ['I2']],
  PLC08: [['I1'], ['R1']],
  PLC09: [['I1', 'I2'], ['I3']],
  PLC10: [
    ['I1', 'I2', 'I4'],
    ['I3', 'I5', 'I6'],
  ],
};
const loads: Record<ExerciseId, string[]> = {
  PLC01: ['H1-'],
  PLC02: ['H1'],
  PLC03: ['H1', 'H2', 'H3'],
  PLC04: ['H1'],
  PLC05: ['H1'],
  PLC06: ['H1'],
  PLC07: ['H1', 'H2'],
  PLC08: ['H1'],
  PLC09: ['H1'],
  PLC10: [...lamps],
};
function checkWiring(id: ExerciseId, wires: Wire[]): Point[] {
  const groups = [...inputMap[id], loads[id]],
    expected = referenceWires(id);
  const points = groups.map((tags) => ({
    label: 'Spoj · ' + tags.join(', '),
    passed: true,
    detail: 'Odziv odgovara referentnom spoju.',
  }));
  const probes: Controls[] = [
    { power: false },
    { power: true },
    ...devices.slice(0, 8).map((d) => ({ power: true, [d]: true })),
  ];
  for (const controls of probes) {
    for (const mask of [0, 1, 2, 4, 8, 15]) {
      const q = Object.fromEntries(outputs.map((k, i) => [k, !!(mask & (1 << i))]));
      const read = (connections: Wire[]) => {
        const p = electrical(connections, controls, q);
        return {
          ...p.inputs,
          ...p.loads,
          ...p.live,
          ...p.returns,
          R1: p.relays[0],
          fault: !!p.fault,
        } as Record<string, boolean>;
      };
      const want = read(expected),
        actual = read(wires);
      groups.forEach((tags, i) => {
        const bad = tags.find((tag) => want[tag] !== actual[tag]);
        if (points[i].passed && (actual.fault || bad)) {
          points[i].passed = false;
          points[i].detail = actual.fault
            ? 'Radna grana javlja kvar.'
            : bad + ' · očekivano ' + Number(want[bad!]) + ', opaženo ' + Number(actual[bad!]) + '.';
        }
      });
    }
  }
  if (id === 'PLC08' && points[2].passed) {
    const disconnected = wires.filter((pair) => !pair.includes('R1-A2'));
    if (electrical(disconnected, { power: true }, { Q1: true }).loads.H1) {
      points[2].passed = false;
      points[2].detail = 'H1 ostaje upaljena i kada zavojnici R1 prekineš povrat.';
    }
  }
  return points;
}
export function grade(project: Project) {
  const wires = referenceWires(project.exercise),
    checks = scenarios(project.exercise);
  const points = checkWiring(project.exercise, project.wires);
  let combined: Point[];
  try {
    const code = compile(project.program, project.language);
    points.push(...checks.map((s) => runScenario(code, wires, s)));
    combined = checks.map((s) => runScenario(code, project.wires, s, true));
  } catch (e) {
    const detail = (e as Error).message;
    points.push(...checks.map((s) => ({ label: s.name, passed: false, detail })));
    combined = [];
  }
  const a = project.prediction,
    d = diagnostics[project.exercise];
  points.push(
    {
      label: 'Predviđanje stanja ' + d.output + ' i ' + d.load,
      passed: a.output === d.expected[0] && a.lamp === d.expected[1],
      detail: 'Usporedi stanje izlaza s napajanjem trošila u opisanom kvaru.',
    },
    {
      label: 'Prepoznavanje prekinutog priključka',
      passed: a.terminal === d.terminal,
      detail: 'Prati vod od izvora do trošila i provjeri oba kraja.',
    },
  );
  return { points, score: points.filter((p) => p.passed).length, combined };
}
