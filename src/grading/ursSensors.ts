import type { Stage } from './replay';
import { near } from './replay';
import { numbers } from './sensorLabs';

type Row = (number | null)[];
type SensorLab = 'LV03' | 'LV04' | 'LV05';
const same = (a: number | null | undefined, b: number | null, tolerance = 0.75) =>
  b === null ? a === null : near(a, b, tolerance);
const finite = (values: Row) => values.filter((v): v is number => v !== null && Number.isFinite(v));
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const tagged = (stage: Stage, name: string) =>
  stage.lines.flatMap((line) => {
    const row = numbers(line.text, name);
    return row ? [row] : [];
  });

function direct(id: SensorLab, out: Stage[], targets: Row[]) {
  const rows = out.map((s) => tagged(s, 'P1'));
  // A preceding measurement can finish just after the input switches. Use the final report.
  const matches = (i: number, column: number, value: number | null) => same(rows[i].at(-1)?.[column], value);
  if (id === 'LV05') {
    const temps = targets.map((v) => finite(v.slice(0, 5)));
    return [
      temps.every((v, i) => matches(i, 0, v.length)),
      temps.every((v, i) => matches(i, 1, Math.min(...v)) && matches(i, 2, Math.max(...v))),
      temps.every((v, i) => matches(i, 3, Math.max(...v) - Math.min(...v)))
    ];
  }
  const valid = targets.map((v) => v.every((n) => n !== null));
  const column = (i: number, a: number, b: number, dst: number) =>
    matches(i, dst, targets[i][a]! - targets[i][b]!);
  const recover = targets.every((v, i) =>
    valid[i] ? Number.isFinite(rows[i].at(-1)?.[0]) : rows[i].at(-1)?.length === 1 && matches(i, 0, null)
  );
  if (id === 'LV04')
    return [
      targets.every((_, i) => !valid[i] || column(i, 0, 1, 0)),
      targets.every((_, i) => !valid[i] || column(i, 2, 3, 1)),
      recover
    ];
  return [-1, 1]
    .map((sign) =>
      targets.every((v, i) => !valid[i] || Math.sign(v[0]! - v[1]!) !== sign || column(i, 0, 1, 0))
    )
    .concat(recover);
}

function errorCounters(out: Stage[]) {
  const rows = out.map((s) => tagged(s, 'P2').at(-1));
  const count = (i: number, j: number) => rows[i]?.[j];
  const valid = (i: number, j: number) => Number.isInteger(count(i, j)) && Number(count(i, j)) >= 0;
  const increases = (i: number, j: number) =>
    valid(i - 1, j) && valid(i, j) && Number(count(i, j)) > Number(count(i - 1, j));
  const a = count(0, 0) === 0 && increases(1, 0) && count(1, 0) === count(2, 0);
  const b = count(0, 1) === 0 && increases(3, 1) && count(3, 1) === count(4, 1);
  const steady = [0, 1].every(
    (j) =>
      count(0, j) === 0 &&
      out.every((_, i) => i === 0 || i === (j ? 3 : 1) || (valid(i, j) && count(i, j) === count(i - 1, j)))
  );
  return [a, b, a && b && steady];
}

export function sensorConditions(id: SensorLab, level: number, out: Stage[], targets: Row[]): boolean[] {
  if (level === 1) return direct(id, out, targets);
  if (level === 2 && id === 'LV04') return errorCounters(out);
  const cumulative = level === 2 && id === 'LV03';
  let window: Row[] = [],
    rawCount = 0,
    reports = 0,
    reliable = true,
    timely = true;
  const good: boolean[] = [];
  let emptyDallas = false,
    availableDallas = false,
    explicitMissing = true;
  for (const [i, stage] of out.entries()) {
    const target = targets[i],
      previous = targets[Math.max(0, i - 1)];
    let fresh = false;
    for (const line of stage.lines) {
      const raw = numbers(line.text, 'UZ');
      if (raw) {
        if (raw.length !== target.length || !raw.every((v, j) => same(v, target[j]) || same(v, previous[j])))
          reliable = false;
        if (raw.length === target.length && raw.every((v, j) => same(v, target[j]))) fresh = true;
        if ((cumulative && reports !== rawCount) || (!cumulative && window.length >= 10)) timely = false;
        rawCount++;
        window.push(raw);
        continue;
      }
      const result = numbers(line.text, 'P' + level);
      if (!result) continue;
      if (cumulative ? !window.length || reports + 1 !== rawCount : window.length !== 10) timely = false;
      const cols = target.map((_, j) => finite(window.map((r) => r[j])));
      if (id === 'LV03' && level === 3) {
        if (cols[1].length) availableDallas = true;
        else {
          emptyDallas = true;
          const token = line.text.trim().split(/[\s;|]+/)[3] ?? '';
          if (!/^(ERR|GRESKA)$/i.test(token)) explicitMissing = false;
        }
      }
      let expected: Row;
      if (cumulative)
        expected = cols.flatMap((c) => (c.length ? [Math.min(...c), Math.max(...c)] : [null, null]));
      else if (id === 'LV05' && level === 3) {
        const means = cols.slice(0, 5).map(mean),
          overall = mean(finite(means));
        expected = means.map((m) => (m === null || overall === null ? null : m - overall));
      } else expected = cols.flatMap((c) => [mean(c), c.length]);
      for (const [j, v] of expected.entries()) good[j] = good[j] !== false && same(result[j], v, 0.16);
      if (!cumulative) window = [];
      reports++;
    }
    if (!fresh) reliable = false;
  }
  const measured =
    reliable &&
    rawCount >= 10 &&
    reports > 0 &&
    timely &&
    (cumulative ? reports === rawCount : window.length < 10);
  const ok = (...cols: number[]) => measured && cols.every((j) => good[j] === true);
  if (id === 'LV03')
    return cumulative
      ? [ok(0, 1), ok(2), ok(3)]
      : [
          measured,
          ok(0),
          ok(2) && emptyDallas && availableDallas && explicitMissing,
          ok(1, 3) && emptyDallas && availableDallas
        ];
  if (id === 'LV04') return [ok(0, 1), ok(2, 3), ok(4, 5), ok(6, 7)];
  return level === 2
    ? [ok(0, 1, 2, 3), ok(4, 5, 6, 7, 8, 9), ok(10, 11, 12, 13, 14, 15)]
    : [ok(0), ok(1), ok(2, 3), ok(4)];
}
