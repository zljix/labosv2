import { contacts, destinations, type Bits } from './panel';

export const kinds = ['IN', 'AND', 'OR', 'NOT', 'RS', 'TON', 'TOF', 'CTU', 'EDGE', 'OUT', 'MSG'] as const;
export type Kind = (typeof kinds)[number];
export type Language = 'LAD' | 'FBD';
export type Action = 'OUT' | 'RS' | 'TON' | 'TOF' | 'CTU' | 'EDGE' | 'MSG';
export const actions: Action[] = ['OUT', 'RS', 'TON', 'TOF', 'CTU', 'EDGE', 'MSG'];
export const ports: Record<Kind, string[]> = {
  IN: [],
  AND: ['A', 'B'],
  OR: ['A', 'B'],
  NOT: ['IN'],
  RS: ['S', 'R'],
  TON: ['IN'],
  TOF: ['IN'],
  CTU: ['CU', 'R'],
  EDGE: ['IN'],
  OUT: ['IN'],
  MSG: ['EN'],
};
export interface Contact {
  tag: string;
  negated: boolean;
}
export interface Rung {
  id: string;
  groups: Contact[][];
  action: Action;
  target: string;
  reset: Contact;
  preset: number;
  message: string;
}
export interface Block {
  id: string;
  kind: Kind;
  tag: string;
  inputs: (string | null)[];
  preset: number;
  message: string;
  x: number;
  y: number;
}
export interface Program {
  lad: Rung[];
  fbd: Block[];
}
export type Instruction = Omit<Block, 'x' | 'y' | 'inputs'> & { inputs: string[] };
export const contact = (tag = 'I1', negated = false): Contact => ({ tag, negated });
export function newRung(id: string): Rung {
  return {
    id,
    groups: [[contact()]],
    action: 'OUT',
    target: 'Q1',
    reset: contact('I2', true),
    preset: 3000,
    message: 'Rad',
  };
}
export function newBlock(id: string, kind: Kind, x = 40, y = 40): Block {
  return {
    id,
    kind,
    tag: kind === 'IN' ? 'I1' : 'Q1',
    inputs: ports[kind].map(() => null),
    preset: kind === 'CTU' ? 3 : 3000,
    message: 'Rad',
    x,
    y,
  };
}
export function nextId(items: { id: string }[], prefix: string) {
  const used = new Set(items.map((item) => item.id));
  let n = 1;
  while (used.has(prefix + n)) n++;
  return prefix + n;
}
function assertId(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^([A-Za-z][A-Za-z0-9_-]{0,31})$/.test(value) ||
    ['constructor', 'prototype', '__proto__'].includes(value)
  )
    throw Error('Nevaljana oznaka elementa programa.');
}
function assertPreset(kind: Kind, preset: number) {
  if (
    ['TON', 'TOF', 'CTU'].includes(kind) &&
    (!Number.isSafeInteger(preset) || preset < (kind === 'CTU' ? 1 : 0) || preset > 600000)
  )
    throw Error('Upiši cijeli prag brojila ili trajanje u milisekundama do 600000.');
}
function checkContact(item: Contact) {
  if (!item || !contacts.includes(item.tag) || typeof item.negated !== 'boolean')
    throw Error('Odaberi postojeću adresu kontakta.');
}
// Incomplete connections are valid drafts. Executing a draft runs the stricter checks below.
export function validateProgram(program: Program) {
  if (
    !program ||
    !Array.isArray(program.lad) ||
    program.lad.length > 48 ||
    !Array.isArray(program.fbd) ||
    program.fbd.length > 160
  )
    throw Error('Projekt podržava do 48 LAD mreža i 160 FBD blokova.');
  const checkIds = (list: { id: string }[]) => {
    for (const item of list) assertId(item?.id);
    if (new Set(list.map((item) => item.id)).size !== list.length)
      throw Error('Oznake elemenata moraju biti jedinstvene.');
  };
  checkIds(program.lad);
  checkIds(program.fbd);
  for (const rung of program.lad) {
    if (
      !actions.includes(rung.action) ||
      !destinations.includes(rung.target) ||
      !Array.isArray(rung.groups) ||
      rung.groups.length > 24
    )
      throw Error('Nevaljana LAD mreža.');
    for (const group of rung.groups) {
      if (!Array.isArray(group) || group.length > 12) throw Error('Previše paralelnih kontakata.');
      group.forEach(checkContact);
    }
    checkContact(rung.reset);
    assertPreset(rung.action, rung.preset);
    if (typeof rung.message !== 'string' || rung.message.length > 80)
      throw Error('Poruka TDE može imati do 80 znakova.');
  }
  for (const block of program.fbd) {
    if (
      !kinds.includes(block.kind) ||
      !Array.isArray(block.inputs) ||
      block.inputs.length !== ports[block.kind].length ||
      !block.inputs.every((id) => id === null || program.fbd.some((other) => other.id === id))
    )
      throw Error('Nevaljan FBD blok ili priključak.');
    if (
      (block.kind === 'IN' && !contacts.includes(block.tag)) ||
      (block.kind === 'OUT' && !destinations.includes(block.tag))
    )
      throw Error('Odaberi postojeću adresu FBD bloka.');
    if (![block.x, block.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 5000))
      throw Error('Položaj bloka je izvan radne površine.');
    assertPreset(block.kind, block.preset);
    if (typeof block.message !== 'string' || block.message.length > 80)
      throw Error('Poruka TDE može imati do 80 znakova.');
  }
}

function ordered(blocks: Instruction[]) {
  const byId = new Map(blocks.map((b) => [b.id, b])),
    visiting = new Set<string>(),
    done = new Set<string>();
  const result: Instruction[] = [];
  function visit(block: Instruction) {
    if (done.has(block.id)) return;
    if (visiting.has(block.id))
      throw Error('Kružna veza kod ' + block.id + '. Za pamćenje upotrijebi RS ili povratni kontakt izlaza.');
    visiting.add(block.id);
    for (const [i, id] of block.inputs.entries()) {
      const src = byId.get(id);
      if (!src) throw Error(block.id + ' · spoji priključak ' + (ports[block.kind][i] ?? 'IN') + '.');
      if (src.kind === 'MSG' || src.kind === 'OUT')
        throw Error(src.id + ' je završni blok. Povratni kontakt dodaj kao ulaz s adresom izlaza.');
      visit(src);
    }
    visiting.delete(block.id);
    done.add(block.id);
    result.push(block);
  }
  blocks.forEach(visit);
  const writes = result.filter((b) => b.kind === 'OUT').map((b) => b.tag);
  if (!writes.length && !result.some((b) => b.kind === 'MSG'))
    throw Error('Dodaj izlaznu zavojnicu ili poruku.');
  if (new Set(writes).size !== writes.length)
    throw Error('Svaki izlaz ili memorijski bit smije imati jednu izlaznu zavojnicu.');
  return result;
}
export function compile(program: Program, language: Language): Instruction[] {
  validateProgram(program);
  if (language === 'FBD')
    return ordered(program.fbd.map((b) => ({ ...b, inputs: b.inputs.map((id) => id ?? '') })));
  const code: Instruction[] = [];
  for (const rung of program.lad) {
    if (!rung.groups.length || rung.groups.some((group) => !group.length))
      throw Error('Mreža ' + rung.id + ' ima prekinutu granu. Dodaj kontakt.');
    const add = (id: string, kind: Kind, ins: string[] = [], tag = '') => {
      code.push({ id, kind, inputs: ins, tag, preset: rung.preset, message: rung.message });
      return id;
    };
    const read = (item: Contact, id: string) => {
      const key = add(id, 'IN', [], item.tag);
      return item.negated ? add(id + '_not', 'NOT', [key]) : key;
    };
    const groups = rung.groups.map((g, i) => {
      const members = g.map((c, j) => read(c, rung.id + '_' + i + '_' + j));
      return members.length === 1 ? members[0] : add(rung.id + '_parallel' + i, 'OR', members);
    });
    let id = groups.length === 1 ? groups[0] : add(rung.id + '_series', 'AND', groups);
    if (rung.action === 'MSG') {
      add(rung.id, 'MSG', [id]);
      continue;
    }
    if (rung.action !== 'OUT') {
      const ins = [id];
      if (rung.action === 'RS' || rung.action === 'CTU') ins.push(read(rung.reset, rung.id + '_reset'));
      id = add(rung.id + '_fn', rung.action, ins);
    }
    add(rung.id, 'OUT', [id], rung.target);
  }
  return ordered(code);
}

export interface Cell {
  on: boolean;
  last: boolean;
  since: number | null;
  count: number;
}
export interface Image {
  bits: Bits;
  cells: Record<string, Cell>;
  values: Bits;
  messages: string[];
  count: number;
}
export const emptyImage = (): Image => ({ bits: {}, cells: {}, values: {}, messages: [], count: 0 });
export function evaluate(code: Instruction[], signals: Bits, old: Image, time: number): Image {
  const next = emptyImage();
  for (const b of code) {
    const pins = b.inputs.map((id) => !!next.values[id]);
    const a = !!pins[0],
      reset = !!pins[1];
    const prior = old.cells[b.id] ?? { on: false, last: false, since: null, count: 0 };
    let on = false,
      since = prior.since,
      count = prior.count;
    switch (b.kind) {
      case 'IN':
        // Outputs are sampled at the scan boundary. Earlier marker coils in this
        // program are already available to subsequent networks in the same scan.
        on = !!(signals[b.tag] ?? (b.tag.startsWith('M') ? next.bits[b.tag] : undefined) ?? old.bits[b.tag]);
        break;
      case 'AND':
        on = pins.every(Boolean);
        break;
      case 'OR':
        on = pins.some(Boolean);
        break;
      case 'NOT':
        on = !a;
        break;
      case 'RS':
        on = !reset && (a || prior.on);
        break;
      case 'EDGE':
        on = a && !prior.last;
        break;
      case 'TON':
        since = a ? (since ?? time) : null;
        on = since !== null && time - since >= b.preset;
        break;
      case 'TOF':
        since = a ? null : prior.last ? time : since;
        on = a || (since !== null && time - since < b.preset);
        break;
      case 'CTU':
        count = reset ? 0 : Math.min(999999, count + (a && !prior.last ? 1 : 0));
        on = count >= b.preset;
        next.count = count;
        break;
      case 'OUT':
        on = a;
        next.bits[b.tag] = on;
        break;
      case 'MSG':
        on = a;
        if (a) next.messages.push(b.message);
        break;
    }
    next.values[b.id] = on;
    if (['TON', 'TOF', 'RS', 'EDGE', 'CTU'].includes(b.kind)) next.cells[b.id] = { on, last: a, since, count };
  }
  next.messages = next.messages.map((s) => s.replaceAll('{N}', String(next.count)));
  return next;
}
