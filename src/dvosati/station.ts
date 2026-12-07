export { stationCriteria } from './stationRules.js';
import { lightTiming } from '../grade4/lightTiming';
import type { Frame } from '../grade4/scenarios';
import { readClassroomWork, type ClassroomWork } from './classroomLight';
import { isStation } from './guide';

export interface Send {
  kind: 'send';
  node: 'P1' | 'P2';
  temp: number;
  rh: number;
  time: number;
}
export interface Get {
  kind: 'get';
  id: string;
}
export interface Light {
  kind: 'light';
  width: number;
  interval: number;
  predicted: number;
}
export type Op = Send | Get | Light;
export interface StationWork {
  ops: Op[];
  classroom?: ClassroomWork;
  answer: string;
}
export const emptyStation = (): StationWork => ({ ops: [], answer: '' });
export function readStation(v: any, id: string): StationWork {
  if (
    !isStation(id) ||
    !v ||
    !Array.isArray(v.ops) ||
    v.ops.length > 80 ||
    typeof v.answer !== 'string' ||
    v.answer.length > 180
  )
    throw Error('Nevaljan zapis dvosata.');
  const ops: Op[] = v.ops.map((o: any) => {
    if (
      id.startsWith('Z') &&
      o?.kind === 'send' &&
      ['P1', 'P2'].includes(o.node) &&
      [o.temp, o.rh].every(Number.isFinite) &&
      Number.isSafeInteger(o.time) &&
      o.time >= 0
    )
      return { kind: 'send', node: o.node, temp: o.temp, rh: o.rh, time: o.time };
    if (
      id.startsWith('Z') &&
      o?.kind === 'get' &&
      typeof o.id === 'string' &&
      /^[A-Za-z0-9-]{1,24}$/.test(o.id)
    )
      return { kind: 'get', id: o.id };
    if (
      id.startsWith('U') &&
      o?.kind === 'light' &&
      Number.isInteger(o.width) &&
      o.width >= 0 &&
      o.width <= 20 &&
      [100, 200, 500].includes(o.interval) &&
      Number.isInteger(o.predicted) &&
      o.predicted >= 0 &&
      o.predicted <= 20
    )
      return { kind: 'light', width: o.width, interval: o.interval, predicted: o.predicted };
    throw Error('Nevaljan ulaz pokusa.');
  });
  const classroom = (id === 'U9.2' || id === 'U9.3') && v.classroom !== undefined ? readClassroomWork(v.classroom) : undefined;
  return { ops, answer: v.answer, ...(classroom && {classroom}) };
}
export function restTrace(ops: Op[]) {
  const records = new Map<string, Send>();
  return ops
    .filter((o): o is Send | Get => o.kind !== 'light')
    .map((o, i) => {
      const id = o.kind === 'send' ? o.node + '-' + (i + 1) : o.id;
      let status: number;
      if (o.kind === 'send') {
        status = o.rh < 0 || o.rh > 100 || o.temp < -40 || o.temp > 85 ? 400 : 201;
        if (status === 201) records.set(id, o);
      } else status = records.has(id) ? 200 : 404;
      return { o, id, status, sample: records.get(id), count: records.size };
    });
}
const luxSeries = [225, 205, 199, 201, 198, 202, 199, 195, 192, 185, 198, 205, 212, 225];
export function lightRun(o: Light) {
  let relay = false;
  const frames: Frame[] = luxSeries.map((lux, i) => {
    const threshold = relay ? 200 + o.width : 200 - o.width;
    relay = lux < threshold;
    return {
      input: { vrijeme: i * o.interval, lux, prag: 200, prisutan: true, nacin: 'AUTO', prostor: 'učionica' },
      output: { relej: relay },
    };
  });
  const metric = lightTiming(frames)!;
  // The sustained demand starts at sample 6. An already-on relay needs no further delay.
  const at = frames.findIndex((f, i) => i >= 6 && f.output.relej);
  const delay = at < 0 ? null : (at - 6) * o.interval;
  return { o, frames, switches: metric.switches, delay };
}
export function stationAssess(id: string, w: StationWork) {
  const answer = w.answer.trim().toUpperCase(),
    tests: { pass: boolean; explanation: string }[] = [];
  const check = (pass: boolean, explanation: string) => tests.push({ pass, explanation });
  if (id.startsWith('Z')) {
    const rows = restTrace(w.ops),
      posts = rows.filter((r) => r.status === 201),
      gets = rows.filter((r) => r.status === 200),
      first = posts[0];
    const evidence =
      rows
        .map((r) => r.id + ' ' + r.status)
        .join(', ')
        .slice(-300) || 'Dnevnik je prazan.';
    const earlier = gets.find((g) =>
      posts.some(
        (p) =>
          rows.indexOf(p) > rows.indexOf(posts.find((x) => x.id === g.id)!) &&
          rows.indexOf(p) < rows.indexOf(g),
      ),
    );
    if (id === 'Z5.1') {
      check(
        posts.some((r) => r.sample?.node === 'P1'),
        evidence,
      );
      check(
        posts.some((r, i) =>
          posts.slice(0, i).some((p) => {
            const a = p.sample!,
              b = r.sample!;
            return a.node === b.node && a.time !== b.time && (a.temp === b.temp) !== (a.rh === b.rh);
          }),
        ),
        evidence,
      );
      check(
        rows.some(
          (r) => r.o.kind === 'send' && (r.o.rh < 0 || r.o.rh > 100) && r.status === 400 && r.count > 0,
        ),
        evidence,
      );
      check(
        !!first && answer === String(posts.length),
        'Pohranjeno: ' + posts.length + ' · odgovor: ' + answer,
      );
    } else if (id === 'Z5.2') {
      check(
        posts.some((p, i) =>
          posts.slice(0, i).some((a) => p.sample!.rh !== a.sample!.rh || p.sample!.temp !== a.sample!.temp),
        ),
        evidence,
      );
      check(!!earlier, evidence);
      const order = posts.map((p) => p.id);
      check(
        gets.some((g, i) => gets.slice(0, i).some((a) => order.indexOf(a.id) > order.indexOf(g.id))),
        evidence,
      );
      check(
        gets.some((g) => g.id === answer && rows.slice(0, rows.indexOf(g)).some((r) => r.status === 404)),
        evidence + ' · ' + answer,
      );
    } else {
      const first3 = posts.slice(0, 3),
        times = first3.map((r) => r.sample!.time);
      check(posts.length >= 3 && new Set(posts.map((r) => r.sample!.node)).size === 2, evidence);
      check(
        first3.some((r, i) => times.slice(0, i).some((t) => t > r.sample!.time)),
        times.join(', ') + ' ms',
      );
      check(gets.length > 0, evidence);
      check(
        new Set(times).size === 3 &&
          first3
            .slice()
            .sort((a, b) => a.sample!.time - b.sample!.time)
            .map((r) => r.id)
            .join(' ') === answer.split(/[,;\s]+/).join(' '),
        'Slijed učenika: ' + answer,
      );
    }
  } else {
    const runs = w.ops.filter((o): o is Light => o.kind === 'light').map(lightRun),
      base = runs.filter((r) => r.o.width === 0);
    const evidence =
      runs
        .map(
          (r) =>
            r.o.width + ' lx/' + r.o.interval + ' ms: ' + r.switches + ' prom., ' + (r.delay ?? '—') + ' ms',
        )
        .join('; ')
        .slice(-400) || 'Nema mjerenja.';
    if (id === 'U9.1') {
      check(base.length > 0, evidence);
      check(
        base.some((r) => r.switches === r.o.predicted),
        evidence,
      );
      check(new Set(base.map((r) => r.o.interval)).size >= 2, evidence);
      check(base.length > 0 && answer === String(base.at(-1)!.delay), evidence + ' · ' + answer);
    } else if (id === 'U9.2') {
      const pairs = runs.filter(
        (r) => r.o.width === 5 && base.some((b) => b.o.interval === r.o.interval && b.switches > r.switches),
      );
      check(base.length > 0, evidence);
      check(pairs.length > 0, evidence);
      check(
        pairs.some((r) => r.o.predicted === r.switches),
        evidence,
      );
      check(pairs.length > 0 && /^195[,;\s]+205$/.test(answer), evidence + ' · ' + answer);
    } else {
      const group = runs.filter((r) => r.o.interval === runs.at(-1)?.o.interval);
      const widths = new Set(group.map((r) => r.o.width)),
        pair = widths.has(2) && widths.has(8);
      const valid = group
        .filter((r) => r.delay !== null && r.delay <= 400)
        .sort((a, b) => a.switches - b.switches || a.delay! - b.delay!);
      check(pair, evidence);
      check(pair && widths.size >= 3, evidence);
      check(pair && group.some((r) => r.switches === r.o.predicted), evidence);
      check(
        pair &&
          widths.size >= 3 &&
          valid.some(
            (r) =>
              r.switches === valid[0].switches && r.delay === valid[0].delay && String(r.o.width) === answer,
          ),
        evidence + ' · ' + answer,
      );
    }
  }
  return tests;
}
