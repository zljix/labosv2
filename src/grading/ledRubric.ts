import type { Project } from '../project/model';
import type { Reading } from './replay';

export const ledConditions = [
  ['D13 ostaje uključen 200 ms.', 'D13 ostaje isključen 200 ms.', 'Ritam 200/200 ms traje najmanje tri ciklusa.'],
  ['Skupina sadrži dva kratka bljeska od 200 ms s razmakom od 200 ms.', 'Nakon para slijedi stanka od 1000 ms.', 'Ista skupina od dva kratka bljeska ponavlja se.'],
  ['Skupina sadrži tri kratka bljeska od 200 ms s razmakom od 200 ms.', 'Nakon trojke slijedi stanka od 1000 ms.', 'Ista skupina od tri kratka bljeska ponavlja se.', 'Konstanta BROJ_TREPTAJA vrijednosti 3 upravlja brojem bljeskova u izvršenoj for-petlji.']
];

export const ledEvidence = ledConditions.map(row => row.join(' '));
const short = (ms: number) => Math.abs(ms-200)<=45;
// delay(1000) may follow the last delay(200) while D13 is already LOW.
const pause = (ms: number) => Math.abs(ms-1000)<=45 || Math.abs(ms-1200)<=45;

export function measureLed(readings: Reading[], level: number, expectedCount = level) {
  const edges = readings.filter((r, i) => !i || r.d13 !== readings[i - 1].d13);
  const start = edges.findIndex(r => r.d13 === 1);
  const active = start < 0 ? [] : edges.slice(start);
  const highs: number[] = [], lows: number[] = [];
  const groups: {highs: number[]; gaps: number[]; pause?: number}[] = [];
  let group = {highs: [] as number[], gaps: [] as number[]};
  for (let i = 0; i < active.length; i++) {
    const edge = active[i], next = active[i + 1];
    if (edge.d13 === null || (next && next.d13 === null)) break;
    const duration = (next?.t ?? readings.at(-1)!.t) - edge.t;
    if (edge.d13 === 1 && next) { highs.push(duration); group.highs.push(duration); }
    if (edge.d13 !== 0) continue;
    if (next) lows.push(duration);
    if (duration >= 400) {
      groups.push({...group, pause: next ? duration : undefined});
      group = {highs: [], gaps: []};
    } else if (next) group.gaps.push(duration);
  }
  const right = (g: typeof group) => g.highs.length === expectedCount && g.highs.every(short)
    && g.gaps.length === expectedCount - 1 && g.gaps.every(short);
  const observed = level === 1
    ? 'Trajanje prvih impulsa na D13 (ms): HIGH ' + (highs.slice(0, 3).map(Math.round).join(', ') || '—')
      + ' · LOW ' + (lows.slice(0, 3).map(Math.round).join(', ') || '—') + '.'
    : 'Broj bljeskova po skupini: ' + (groups.slice(0, 4).map(g => g.highs.length).join(', ') || '—')
      + '. Izmjerene stanke (ms): ' + (groups.filter(g => g.pause !== undefined).slice(0, 3).map(g => Math.round(g.pause!)).join(', ') || '—') + '.';
  const on = highs.length >= 2 && highs.every(short), off = lows.length >= 2 && lows.every(short);
  const flags = level === 1 ? [on, off, on && off && Math.min(highs.length, lows.length) >= 3]
    : [groups.some(right), groups.some(g => right(g) && g.pause !== undefined && pause(g.pause)),
       groups.length >= 2 && groups.every(right)];
  return {flags, observed};
}

// Change only the use of the named constant inside for headers. A dead loop or
// a hard-coded waveform will not change the measured number of D13 pulses.
export function ledLoopProbe(p: Project): Project | undefined {
  const files = {...p.files};
  let declared = false, modified = false;
  for (const [path, source] of Object.entries(files)) {
    if (!/\.(?:ino|c|cpp|h|hpp)$/.test(path)) continue;
    const masked = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g, m => ' '.repeat(m.length));
    declared ||= /\b(?:const|constexpr)\b[^;{}]*\bBROJ_TREPTAJA\b\s*[=({]|^\s*#\s*define\s+BROJ_TREPTAJA\b/m.test(masked);
    const loops = /\bfor\s*\(/g, positions: number[] = [];
    for (let match; (match = loops.exec(masked));) {
      const start = loops.lastIndex;
      let depth = 1, end = start;
      for (; end < masked.length && depth; end++) {
        if (masked[end] === '(') depth++;
        if (masked[end] === ')') depth--;
      }
      if (depth) break;
      for (const use of masked.slice(start, end - 1).matchAll(/\bBROJ_TREPTAJA\b/g)) positions.push(start + use.index!);
      loops.lastIndex = end;
    }
    for (const i of positions.reverse()) {
      files[path] = files[path].slice(0, i) + '((BROJ_TREPTAJA)==3?2:(BROJ_TREPTAJA))' + files[path].slice(i + 'BROJ_TREPTAJA'.length);
      modified = true;
    }
  }
  if (declared && modified) return {...p, files};
}
