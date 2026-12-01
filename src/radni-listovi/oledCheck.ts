import type { SimulationFrame } from '../circuit/compile';
import { litPixel } from './frameCheck';

type Row = SimulationFrame['i2cTrace'][number];
export const oledWindowMs = 3000;
export const oledStableMs = 100;
export const oledCriteria = [
  { id: 'sabirnica', description: 'Zaslon 0x3C potvrđuje upis naredbe i upis podataka.', maxPoints: 2 },
  { id: 'slika-a', description: 'U okviru se stabilno prikazuje traka širine 8 piksela.', maxPoints: 4 },
  {
    id: 'slika-b',
    description: 'Nakon slike A u istom se okviru stabilno prikazuje traka širine 16 piksela.',
    maxPoints: 4,
  },
];
export interface OledEvidence {
  finished?: boolean;
  command?: Row;
  data?: Row;
  a?: { timeMs: number; bytes: number[] };
  b?: { timeMs: number; bytes: number[] };
}
export function oledScores(e: OledEvidence) {
  const passed = [!!(e.command && e.data), !!e.a, !!e.b];
  return oledCriteria.map((c, i) => ({ ...c, points: passed[i] ? c.maxPoints : 0, passed: passed[i] }));
}

// Check the complete 128 × 12 region, including the empty space inside the frame.
function matchesBar(bytes: number[], width: number) {
  for (let y = 45; y < 57; y++)
    for (let x = 0; x < 128; x++) {
      const border = y === 45 || y === 56 || x === 0 || x === 127;
      const fill = y >= 47 && y < 55 && x >= 2 && x < 2 + width;
      if (litPixel(bytes, x, y) !== (border || fill)) return false;
    }
  return true;
}
export function trackOled(id: string) {
  const evidence: OledEvidence = {};
  let stableSince: number | undefined;
  let prematureSince: number | undefined;
  let reversed = false;
  return {
    evidence,
    observe(frame: SimulationFrame) {
      if (evidence.finished) return false;
      if (frame.timeMs > oledWindowMs) {
        evidence.finished = true;
        return true;
      }
      const d = frame.displays?.[id];
      if (!d?.powered || !d.on || d.height !== 64 || d.bytes.length !== 1024) {
        stableSince = prematureSince = undefined;
        return false;
      }
      let changed = false;
      for (const row of frame.i2cTrace) {
        if (evidence.command && evidence.data) break;
        if (row.address !== 0x3c || row.operation !== 'W' || row.result !== 'ACK' || row.length < 2) continue;
        const key = [0, 0x80].includes(row.bytes[0])
          ? 'command'
          : [0x40, 0xc0].includes(row.bytes[0])
            ? 'data'
            : undefined;
        if (key && !evidence[key]) {
          evidence[key] = { ...row, bytes: [...row.bytes] };
          changed = true;
        }
      }
      if (!evidence.a && evidence.data && matchesBar(d.bytes, 16)) {
        prematureSince ??= frame.timeMs;
        if (frame.timeMs - prematureSince >= oledStableMs) reversed = true;
      } else prematureSince = undefined;
      if (
        !evidence.command ||
        !evidence.data ||
        (evidence.a && reversed) ||
        !matchesBar(d.bytes, evidence.a ? 16 : 8)
      ) {
        stableSince = undefined;
        return changed;
      }
      stableSince ??= frame.timeMs;
      if (frame.timeMs - stableSince >= oledStableMs) {
        evidence[evidence.a ? 'b' : 'a'] = { timeMs: frame.timeMs, bytes: Array.from(d.bytes) };
        if (evidence.b) evidence.finished = true;
        stableSince = undefined;
        return true;
      }
      return changed;
    },
  };
}
export function oledTraceText(e: OledEvidence) {
  const hex = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(2, '0');
  return (
    [
      ['Naredba', e.command],
      ['Podaci', e.data],
    ] as const
  ).flatMap(([label, r]) =>
    r
      ? [
          label +
            ' · ' +
            Math.round(r.timeMs) +
            ' ms · W ' +
            hex(r.address) +
            ' · ' +
            r.result +
            ' · ' +
            r.length +
            ' B · početak prijenosa ' +
            r.bytes.map(hex).join(' '),
        ]
      : [],
  );
}
