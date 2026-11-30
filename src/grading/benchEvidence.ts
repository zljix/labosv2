import { buildNets } from '../circuit/netlist';
import { keyOf, parseCircuit, terminals, type Circuit } from '../circuit/model';
import type { Project } from '../project/model';
export function probe(circuit: Circuit, a: string, b: string, power: boolean, mode: 'V' | 'spoj') {
  const net = buildNets(circuit),
    first = net.byTerminal.get(a),
    second = net.byTerminal.get(b);
  if (!first || !second) return 'Odaberi obje sonde.';
  if (mode === 'spoj')
    return power
      ? 'Isključi napajanje modela.'
      : first === second
        ? 'Kontinuitet · isti vod'
        : 'Različiti vodovi';
  if (!power) return '0,00 V';
  if (first === second) return '0,00 V';
  const voltage = (n: typeof first) => {
    const roles = n.terminals.flatMap((t) =>
      t.role === '3v3' ? [3.3] : t.role === '5v' ? [5] : t.role === 'ground' ? [0] : [],
    );
    return new Set(roles).size === 1 ? roles[0] : undefined;
  };
  const x = voltage(first),
    y = voltage(second);
  return x === undefined || y === undefined
    ? 'Potencijal nije određen naponskim vodom.'
    : (x - y).toFixed(2).replace('.', ',') + ' V';
}
export function divider(ldr: number, fixed: number) {
  return (3.3 * fixed) / (ldr + fixed);
}
export type Reading =
  | { kind: 'probe'; mode: 'V' | 'spoj'; a: string; b: string; power: boolean; circuit: Circuit }
  | { kind: 'divider'; ldr: number; fixed: number; expected: number | null }
  | { kind: 'reference'; ref: number; reading: number; offset: number }
  | { kind: 'part'; name: string; reason: string }
  | { kind: 'wire'; circuit: Circuit };

const evidenceFile = 'mjerni-pokusi.json';
function readings(project: Project): Reading[] {
  try {
    const raw = JSON.parse(project.files[evidenceFile] ?? '[]');
    return Array.isArray(raw) ? raw.slice(-16).filter((row) => row && typeof row === 'object') : [];
  } catch {
    return [];
  }
}
export function appendReading(project: Project, reading: Reading) {
  const values = [...readings(project), reading].slice(-16);
  while (values.length > 1 && new TextEncoder().encode(JSON.stringify(values)).length > 120000)
    values.shift();
  return { [evidenceFile]: JSON.stringify(values) };
}
const benchGroups: Record<string, 'probe' | 'divider' | 'reference' | 'prototype'> = {
  'V1.2': 'probe',
  'V1.3': 'probe',
  'V1.5': 'divider',
  'V1.7': 'reference',
  'V1.8': 'reference',
  'V3.1': 'prototype',
  'V3.2': 'prototype',
  'V3.3': 'prototype',
  'V3.4': 'prototype',
  'V3.5': 'prototype',
};
export function benchGroup(key: string) {
  const [track, id] = key.split('/');
  return track === 'us' || (track === 'iot' && id && !id.startsWith('V3.')) ? benchGroups[id] : undefined;
}
export const benchGoals = {
  probe: [
    'Izmjeri napon između naponskog voda i mase.',
    'Isključi napajanje. Na istim dvama različitim priključcima zabilježi prekid i kontinuitet nakon popravka.',
  ],
  divider: [
    'Izračunaj ADC = 4095 × R / (LDR + R). Upiši i zabilježi zaokruženo očitanje.',
    'Zadrži isti donji otpornik. Promijeni otpor LDR-a i točno izračunaj novu, različitu točku.',
  ],
  reference: [
    'Nađi nenultu korekciju koja izjednačava referencu i očitanje.',
    'Istu korekciju provjeri na još dvjema različitim referencama. Dopušteno preostalo odstupanje je 0,3 °C za temperaturu ili 1° za kut.',
  ],
  prototype: [
    'Odaberi dio za zadani sklop i zapiši razlog odabira.',
    'Zabilježi prekinuti podatkovni vod. U uređivaču ga popravi i zabilježi isti priključak povezan s odgovarajućim GPIO-om.',
  ],
};
function editable(raw: unknown, p: Project) {
  try {
    const c = parseCircuit(raw, p.board.id);
    return c.kind === 'editable' ? c : undefined;
  } catch {
    return undefined;
  }
}
export function prototypePart(exercise: string) {
  return ['V3.2', 'V3.4'].includes(exercise) ? 'SG90' : 'DS18B20';
}
function signal(c: Circuit, expected: ReturnType<typeof prototypePart>) {
  const board = c.components.find((p) => p.kind === 'board'),
    sensor = expected === 'DS18B20';
  const part = c.components.find((p) => p.kind === (sensor ? 'ds18b20' : 'sg90'));
  if (!board || !part) return;
  const gpio = terminals(board).find((t) => t.gpio === (sensor ? 4 : 14));
  if (!gpio) return;
  const endpoint = { component: part.id, pin: sensor ? 'DQ' : 'SIG' };
  return {
    key: keyOf(endpoint) + '/' + keyOf(gpio),
    part: sensor ? 'DS18B20' : 'SG90',
    connected: buildNets(c).connected(endpoint, gpio),
  };
}
export function benchResults(key: string, project: Project): [boolean, boolean] {
  const rows = readings(project);
  switch (benchGroup(key)) {
    case 'probe': {
      let voltage = false,
        repair = false;
      const open = new Set<string>();
      for (const row of rows) {
        if (row.kind !== 'probe' || row.a === row.b || typeof row.power !== 'boolean') continue;
        const c = editable(row.circuit, project);
        if (!c || typeof row.a !== 'string' || typeof row.b !== 'string') continue;
        const result = probe(c, row.a, row.b, row.power, row.mode),
          pair = [row.a, row.b].sort().join('/');
        if (row.mode === 'V' && row.power && /^-?(3,30|5,00) V$/.test(result)) voltage = true;
        if (row.mode === 'spoj' && !row.power) {
          if (result === 'Različiti vodovi') open.add(pair);
          if (open.has(pair) && result === 'Kontinuitet · isti vod') repair = true;
        }
      }
      return [voltage, repair];
    }
    case 'divider': {
      const points = rows.filter(
        (r): r is Extract<Reading, { kind: 'divider' }> =>
          r.kind === 'divider' &&
          Number.isFinite(r.ldr) &&
          r.ldr >= 1000 &&
          r.ldr <= 80000 &&
          [4700, 10000, 22000].includes(r.fixed) &&
          r.expected !== null &&
          Number.isInteger(r.expected) &&
          Math.abs(r.expected - Math.round((4095 * divider(r.ldr, r.fixed)) / 3.3)) <= 1,
      );
      return [
        points.length > 0,
        points.some((a) =>
          points.some((b) => a.fixed === b.fixed && a.ldr !== b.ldr && a.expected !== b.expected),
        ),
      ];
    }
    case 'reference': {
      const isAngle = key.endsWith('V1.8'),
        tolerance = isAngle ? 1 : 0.3,
        min = isAngle ? 0 : -55,
        max = isAngle ? 180 : 125;
      const groups = new Map<number, Set<number>>();
      for (const row of rows) {
        if (
          row.kind !== 'reference' ||
          ![row.ref, row.reading, row.offset].every(Number.isFinite) ||
          row.ref < min ||
          row.ref > max ||
          row.reading < min ||
          row.reading > max ||
          row.offset === 0 ||
          Math.abs(row.reading + row.offset - row.ref) > tolerance ||
          Math.abs(row.reading + row.offset - row.ref) >= Math.abs(row.reading - row.ref)
        )
          continue;
        const refs = groups.get(row.offset) ?? new Set<number>();
        refs.add(row.ref);
        groups.set(row.offset, refs);
      }
      return [groups.size > 0, [...groups.values()].some((refs) => refs.size >= 3)];
    }
    case 'prototype': {
      const expected = prototypePart(key.split('/')[1]);
      const final = project.circuit.kind === 'editable' ? signal(project.circuit, expected) : undefined;
      let part = false,
        broken = false,
        repaired = false;
      for (const r of rows) {
        if (r.kind === 'part' && r.name === final?.part && typeof r.reason === 'string' && r.reason.trim())
          part = true;
        if (r.kind !== 'wire' || !final) continue;
        const c = editable(r.circuit, project),
          state = c && signal(c, expected);
        if (!state || state.key !== final.key) continue;
        if (!state.connected) broken = true;
        else if (broken) repaired = true;
      }
      return [part, Boolean(repaired && final?.connected)];
    }
    default:
      return [false, false];
  }
}
