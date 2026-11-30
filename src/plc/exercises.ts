import { type Wire } from './panel';
import {
  compile,
  contact,
  newBlock,
  newRung,
  ports,
  type Action,
  type Block,
  type Contact,
  type Program,
  type Rung,
} from './program';
import type { ExerciseId } from './course';

const button = (device: string, input: number, live: number): Wire[] => [
  ['L' + live, device + '-A'],
  [device + '-B', 'I' + input],
];
const lamp = (id: number, load: string, live = id + 8, ground = id): Wire[] => [
  ['L' + live, 'Q' + id + '.1'],
  ['Q' + id + '.2', load + '+'],
  [load + '-', 'M' + ground],
];
const sensor = (i: number, l: number, m: number): Wire[] => [
  ['L' + l, 'B1+'],
  ['B1-', 'M' + m],
  ['B1-S', 'I' + i],
];
const ls = (i: number, l: number): Wire[] => [
  ['L' + l, 'LS-C'],
  ['LS-NO', 'I' + i],
];
export const e06: Wire[] = [...button('START', 1, 13), ...button('STOP', 2, 14), ...lamp(1, 'H1', 15, 7)];
export function referenceWires(id: ExerciseId): Wire[] {
  switch (id) {
    case 'PLC01':
      return [...button('START', 1, 13), ...lamp(1, 'H1', 15, 7)];
    case 'PLC02':
      return structuredClone(e06);
    case 'PLC03':
      return [
        ...button('S1', 1, 1),
        ...button('S2', 2, 2),
        ...lamp(1, 'H1'),
        ...lamp(2, 'H2'),
        ...lamp(3, 'H3'),
      ];
    case 'PLC04':
      return [...button('S1', 1, 1), ...lamp(1, 'H1'), ...lamp(2, 'H2')];
    case 'PLC05':
      return [...button('S1', 1, 1), ...button('S2', 2, 2), ...lamp(1, 'H1')];
    case 'PLC06':
      return [...ls(1, 1), ['LS-NC', 'I2'], ...button('S1', 3, 2), ...lamp(1, 'H1')];
    case 'PLC07':
      return [...sensor(1, 1, 8), ...button('S1', 2, 2), ...lamp(1, 'H1'), ...lamp(2, 'H2')];
    case 'PLC08':
      return [
        ...button('START', 1, 1),
        ['L2', 'Q1.1'],
        ['Q1.2', 'R1-A1'],
        ['R1-A2', 'M1'],
        ['L3', 'R1-11'],
        ['R1-14', 'H1+'],
        ['H1-', 'M2'],
      ];
    case 'PLC09':
      return [...button('START', 1, 1), ...button('STOP', 2, 2), ...sensor(3, 3, 8), ...lamp(1, 'H1')];
    case 'PLC10':
      return [
        ...button('START', 1, 1),
        ...button('STOP', 2, 2),
        ...sensor(3, 3, 8),
        ...button('SW1', 4, 4),
        ...ls(5, 5),
        ...button('S1', 6, 6),
        ...lamp(1, 'H1'),
        ...lamp(2, 'H2'),
        ...lamp(3, 'H3'),
        ...lamp(4, 'BZ'),
      ];
  }
}
const term = (s: string) => contact(s.replace(/^!/, ''), s.startsWith('!'));
function rung(
  id: string,
  expr: string,
  target: string,
  action: Action = 'OUT',
  preset = 3000,
  reset = '!I2',
  message = '',
): Rung {
  // Each space separates series groups. A vertical bar places contacts in parallel.
  return {
    ...newRung(id),
    groups: expr.split(' ').map((part) => part.split('|').map(term)),
    target,
    action,
    preset,
    reset: term(reset),
    message,
  };
}
function ladders(id: ExerciseId): Rung[] {
  switch (id) {
    case 'PLC01':
    case 'PLC08':
      return [rung('r1', 'I1', 'Q1')];
    case 'PLC02':
      return [rung('r1', 'I2 I1|Q1', 'Q1')];
    case 'PLC03':
      return [rung('r1', 'I1 I2', 'Q1'), rung('r2', 'I1|I2', 'Q2'), rung('r3', '!I1', 'Q3')];
    case 'PLC04':
      return [rung('r1', 'I1', 'Q1', 'TON', 3000), rung('r2', 'I1', 'Q2', 'TOF', 2000)];
    case 'PLC05':
      return [rung('r1', 'I1', 'Q1', 'CTU', 3, 'I2')];
    case 'PLC06':
      return [rung('r1', 'I1 I3', 'Q1')];
    case 'PLC07':
      return [rung('r1', 'I1', 'Q1'), rung('r2', 'I1', 'Q2', 'CTU', 3, 'I2')];
    case 'PLC09':
      return [
        rung('r1', 'I2 !F2 I1|F1|Q1', 'Q1'),
        rung('r2', 'I3', 'M1', 'CTU', 3, 'F2'),
        rung('r3', 'Q1', 'M1', 'MSG', 0, 'I1', 'Rad · komada {N}'),
        rung('r4', '!Q1', 'M1', 'MSG', 0, 'I1', 'Spremno · komada {N}'),
      ];
    case 'PLC10':
      return [
        rung('r1', 'I5', 'M1', 'TON', 2000),
        rung('r2', 'I1', 'M2', 'EDGE'),
        rung('r3', 'I6', 'M3', 'EDGE'),
        rung('r4', 'I3', 'M9', 'EDGE'),
        rung('r5', 'M4 M9', 'M5', 'CTU', 3, 'F2'),
        rung('r6', 'M4 !I5|!I2', 'M6'),
        rung('r7', '!F2 M6|M7', 'M7'),
        rung('r8', '!F2 !F1 M11|M6', 'M11'),
        rung('r9', 'I4 I2 I5 M1 !M5 !M7 !F2 M2|M4', 'M4'),
        rung('r10', '!I4 I2 M3', 'M10'),
        rung('r11', 'I2 M4|M10', 'Q1'),
        rung('r12', 'M5', 'Q2'),
        rung('r13', 'M7', 'Q3'),
        rung('r14', 'M11', 'Q4'),
        rung('r15', 'M4', 'M1', 'MSG', 0, 'I1', 'Transport · {N}'),
        rung('r16', 'M5', 'M1', 'MSG', 0, 'I1', 'Serija završena · {N}'),
        rung('r17', 'M7', 'M1', 'MSG', 0, 'I1', 'Prekid · {N}'),
        rung('r18', '!M4 !M5 !M7', 'M1', 'MSG', 0, 'I1', 'Spremno · {N}'),
      ];
  }
}
function fbdE06(): Block[] {
  const block = (id: string, kind: Block['kind'], tag: string, ins: string[], x: number, y: number): Block => ({
    ...newBlock(id, kind, x, y),
    tag,
    inputs: ins,
  });
  return [
    block('n1', 'IN', 'I1', [], 25, 28),
    block('n2', 'IN', 'I2', [], 25, 148),
    block('n3', 'AND', '', ['n1', 'n2'], 175, 25),
    block('n4', 'NOT', '', ['n2'], 175, 150),
    block('n5', 'RS', '', ['n3', 'n4'], 330, 65),
    block('n6', 'OUT', 'Q1', ['n5'], 480, 65),
  ];
}
function graphFor(lad: Rung[]): Block[] {
  const code = compile({ lad, fbd: [] }, 'LAD'),
    blocks: Block[] = [];
  const ids = new Map<string, string>(),
    depths = new Map<string, number>(),
    rows = new Map<number, number>();
  const emit = (kind: Block['kind'], ins: string[], tag: string, preset: number, message: string) => {
    const depth = ins.length ? Math.max(...ins.map((id) => depths.get(id)!)) + 1 : 0;
    const row = rows.get(depth) ?? 0;
    const id = 'n' + (blocks.length + 1);
    blocks.push({ ...newBlock(id, kind, 20 + depth * 145, 18 + row * 81), tag, preset, message, inputs: ins });
    rows.set(depth, row + 1);
    depths.set(id, depth);
    return id;
  };
  for (const op of code) {
    const ins = op.inputs.map((id) => ids.get(id)!);
    while (ins.length > ports[op.kind].length) {
      const pair = ins.splice(0, 2);
      ins.unshift(emit(op.kind, pair, '', 0, ''));
    }
    ids.set(op.id, emit(op.kind, ins, op.tag, op.preset, op.message));
  }
  return blocks;
}
export function referenceProgram(id: ExerciseId): Program {
  const lad = ladders(id);
  return { lad, fbd: id === 'PLC02' ? fbdE06() : graphFor(lad) };
}
export function starterProgram(id: ExerciseId): Program {
  if (id === 'PLC10') {
    const program = referenceProgram(id);
    // Reuse the sensor, counter and message networks from the preceding exercises.
    // Leave the same three control decisions to the pupil in either language.
    const decisions = new Set(['M6', 'Q1', 'Q2']);
    for (const network of program.lad) {
      if (network.action === 'OUT' && decisions.has(network.target)) network.groups = [];
    }
    for (const block of program.fbd) {
      if (block.kind === 'OUT' && decisions.has(block.tag)) block.inputs = [null];
    }
    return program;
  }
  // Begin with a contact and coil that the pupil can edit.
  const lad = [newRung('r1')];
  const fbd = [newBlock('n1', 'IN', 25, 55), newBlock('n2', 'OUT', 245, 55)];
  if (id === 'PLC01') {
    lad[0].groups = [];
  } // Introduce the first missing contact in the guided exercise.
  return { lad, fbd };
}
export const signalText = (c: Contact) => (c.negated ? '¬' : '') + c.tag;
