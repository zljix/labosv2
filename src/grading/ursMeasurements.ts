import { bottomBar, hasText, screen, textBounds } from './screen';
import { last, lines, motorPwm, near, type Stage } from './replay';
import { numbers } from './sensorLabs';
import type { PartialLab } from './ursRubrics';

const rows = (s: Stage, tag: string) =>
  s.lines.flatMap((l) => {
    const r = numbers(l.text, tag);
    return r ? [r] : [];
  });
const countIs = (s: Stage, n: number) => rows(s, 'P2').some((r) => r.length === 1 && r[0] === n);
const relay = (s: Stage, on: boolean) => last(s)?.relay === on;
const pulse = (s: Stage) => last(s)?.pulse;
const angle = (s: Stage, value: number) => near(pulse(s), 544 + (value * (2400 - 544)) / 180, 20);
const led = (s: Stage) => !!s.frame && Object.values(s.frame.leds).some((l) => l.currentMa > 0.35);
const hasValue = (s: Stage, name: string, v: number) =>
  new RegExp('\\b' + name + '=' + v + '\\b').test(lines(s));
const hasScreen = (s: Stage, v: string) => hasText(screen(s, true), v);
const duty = (s: Stage) => motorPwm(s.frame) ?? NaN;

function stoppedPromptly(s: Stage) {
  const low = s.readings.findIndex((r) => (r.motorPwm ?? Infinity) < 2);
  return (
    low >= 0 &&
    s.readings[low].t - s.readings[0].t <= 45 &&
    s.readings.slice(low).every((r) => (r.motorPwm ?? Infinity) < 2)
  );
}
function risingRamp(stages: Stage[]) {
  // An AVR frame averages D5 for about 16 ms. Compare plateaux with allowance for that sampling error.
  const points = stages.flatMap((s) => s.readings).filter((r) => r.motorPwm !== undefined);
  return (
    points.length >= 5 &&
    points.every(
      (r, i) =>
        !i ||
        (r.motorPwm! >= points[i - 1].motorPwm! - 6 &&
          r.motorPwm! - points[i - 1].motorPwm! <= 5 * Math.ceil((r.t - points[i - 1].t) / 50) + 6)
    )
  );
}

function lightAverage(stages: Stage[]) {
  const inputs = [780, 100, 710, 120];
  const records = stages.map((stage) =>
    stage.lines.flatMap((line) => {
      const r = numbers(line.text, 'P2');
      return r ? [{ t: line.t, r }] : [];
    })
  );
  const realSamples = records.every((series, i) => {
    const current = inputs[i],
      previous = inputs[Math.max(0, i - 1)];
    return (
      series.length > 0 &&
      series.some(({ r }) => r.slice(0, 5).length === 5 && r.slice(0, 5).every((v) => near(v, current, 8))) &&
      series.every(
        ({ r }) =>
          r.length >= 5 &&
          r.slice(0, 5).every((v) => Number.isInteger(v) && (near(v, current, 8) || near(v, previous, 8)))
      )
    );
  });
  const mixed = (r: (number | null)[]) =>
    Math.max(...(r.slice(0, 5) as number[])) - Math.min(...(r.slice(0, 5) as number[])) > 150;
  const changing = realSamples && records.slice(1).every((series) => series.some(({ r }) => mixed(r)));
  const means =
    changing &&
    records.every((series) =>
      series.every(
        ({ r }) => r.length === 6 && near(r[5], (r.slice(0, 5) as number[]).reduce((a, b) => a + b) / 5, 1)
      )
    );
  const follows =
    means &&
    records.slice(1).every((series, j) => {
      const on = j !== 1,
        stage = stages[j + 1],
        cross = (v: number) => (on ? v <= 200 : v >= 650);
      const filtered = series.find(({ r }) => cross(r[5]!));
      const firstRaw = series.find(({ r }) => cross(r[4]!));
      const change = stage.readings.find((r) => r.relay === on);
      // Serial transmission at 9600 baud can complete after the physical GPIO transition.
      return (
        !!filtered &&
        !!firstRaw &&
        !!change &&
        filtered.t > firstRaw.t &&
        near(change.t, filtered.t, 80) &&
        change.t > (filtered.t + firstRaw.t) / 2 - 16 &&
        relay(stage, on)
      );
    });
  return [changing, means, follows];
}

function stepper(id: 'LV15' | 'LV15B', level: number, s: Stage[], reference?: Stage[]) {
  const driver = id === 'LV15B';
  const pulses = (v: Stage) => (driver ? last(v)?.steps : v.frame?.avr?.coils?.commands) ?? 0;
  const pos = (v: Stage) => (driver ? last(v)?.drive : last(v)?.coils);
  const atRest = (v: Stage) => {
    const d = Object.values(v.frame?.steppers?.drivers ?? {})[0];
    return driver
      ? !!d && !d.enabled && !d.rejected
      : v.frame?.avr?.coils?.errors === 0 && Object.values(v.frame.leds).every((l) => l.currentMa < 0.05);
  };
  const goodMotion = (v: Stage) => pulses(v) > 1 && Math.abs(pos(v) ?? 0) > 0;
  const first = pulses(s[2]);
  if (level === 1) {
    const motor = Object.values(s[2].frame?.steppers?.motors ?? {})[0];
    const d = Object.values(s[2].frame?.steppers?.drivers ?? {})[0];
    const target = driver ? Math.round(((motor?.fullSteps ?? 0) * (d?.resolution ?? 0)) / 4) : 256;
    return [goodMotion(s[2]), first > 0 && first === target, first > 0 && atRest(s[2])];
  }
  if (level === 2)
    return [
      goodMotion(s[2]) && atRest(s[2]),
      first > 1 && pulses(s[4]) === first * 2,
      goodMotion(s[2]) && pulses(s[4]) > first && pos(s[4]) === 0 && atRest(s[4])
    ];
  const partial = pulses(s[3]),
    full = reference ? pulses(reference[2]) : 0;
  const interrupted = partial > 0 && partial < full && pulses(s[4]) === partial;
  const reported = [s[3], s[4]].some((v) => rows(v, 'P3').some((r) => r.length === 1 && r[0] === partial));
  return [
    interrupted,
    interrupted && atRest(s[4]),
    interrupted && reported,
    interrupted && pulses(s[6]) - partial === full && atRest(s[6])
  ];
}

function motor(level: number, stages: Stage[], alternate?: Stage[]) {
  const d = stages.map(duty);
  if (level === 1)
    return [d[0] < 2 && d[1] < 2 && d[2] > 0, near(d[2], 80, 7) && near(d[4], 200, 7), near(d[3], 140, 7)];
  if (level === 2) {
    const ramp = d[0] < 2 && d[1] >= 15 && d[1] <= 35 && risingRamp(stages.slice(0, 2));
    return [
      ramp,
      ramp && d[2] > d[1] + 15 && d[2] <= 75 && risingRamp(stages.slice(1, 3)),
      d[2] > 0 && stoppedPromptly(stages[3]) && d.slice(3).every((v) => v < 2)
    ];
  }
  const a = alternate?.map(duty) ?? [];
  const first = d[1] > 20 && d[2] < 2;
  const second = first && d[3] > 20 && d[4] < 2;
  return [
    first,
    second,
    a[5] > 20 && !!alternate && stoppedPromptly(alternate[6]) && a.slice(6).every((v) => v < 2),
    second && d[5] < 2 && d.slice(6).every((v) => v < 2)
  ];
}

export function hardwareConditions(
  id: Exclude<PartialLab, 'LV03' | 'LV04' | 'LV05'>,
  n: number,
  s: Stage[],
  seed: number,
  label: string,
  alternate?: Stage[]
): boolean[] {
  const on = (i: number) => relay(s[i], true),
    off = (i: number) => relay(s[i], false);
  if (id === 'LV14') return motor(n, s, alternate);
  if (id === 'LV15' || id === 'LV15B') return stepper(id, n, s, alternate);
  if (id === 'LV02') {
    const displays = s.map((v) => screen(v));
    if (n === 1) {
      const names = displays.map((d) => (label.length >= 2 ? textBounds(d, label) : undefined));
      const classes = displays.map((d) => textBounds(d, '4.f'));
      return [
        names.every(Boolean),
        classes.every(Boolean),
        names.every((name, i) => !!name && !!classes[i] && name.bottom < classes[i]!.top)
      ];
    }
    if (n === 2) {
      const stars = displays.map((d) => hasText(d, '*', [90, 0, 128, 17]));
      const first = stars[0] && !!displays[1] && !stars[1];
      return [stars[0], first, first && stars[2] && !!displays[3] && !stars[3]];
    }
    const bars = displays.map(bottomBar),
      [a, b, c] = bars;
    const growing = !!(a && b && c && a.fill < b.fill && b.fill < c.fill);
    const at = (i: number, sec: number) =>
      !!bars[i] && near(bars[i]!.fill, ((bars[i]!.width - 2) * sec) / 59, 4);
    return [
      !!a && bars.every((bar) => bar?.width === a.width),
      growing,
      !!a && !!b && a.fill < b.fill && at(0, 1) && at(1, 5),
      growing && at(2, 11)
    ];
  }
  if (id === 'LV06') {
    if (n === 1) return [angle(s[0], 30), angle(s[1], 150), angle(s[2], 90)];
    if (n === 2)
      return [
        angle(s[0], 30),
        angle(s[1], 91) && near(pulse(s[2]), pulse(s[1]) ?? NaN, 5),
        angle(s[1], 91) && Number(pulse(s[3])) > Number(pulse(s[2])) + 22
      ];
    const path = (v: Stage, sign: number) => {
      const values = v.readings.flatMap((r) => (r.pulse === null ? [] : [r.pulse]));
      const change = sign * (values.at(-1)! - values[0]);
      return [
        change > 100,
        values.length >= 5 &&
          change > 180 &&
          change < 430 &&
          values.slice(1).every((x, i) => sign * (x - values[i]) >= -8 && Math.abs(x - values[i]) <= 29)
      ];
    };
    const up = path(s[1], 1),
      down = path(s[2], -1);
    return [up[0], up[0] && down[0], up[1], down[1]];
  }
  if (id === 'LV07') {
    const end = s.length - 1,
      states = n === 3 ? [false, true, true, false] : [false, true, true, true, false];
    const text = s.every((v, i) => relay(v, states[i]) && hasScreen(v, states[i] ? 'UKLJUCEN' : 'ISKLJUCEN'));
    const colors = s.map((v) => screen(v, true)?.pixel(64, 64));
    const colored =
      colors.every((v, i) => v !== undefined && v === colors[states[i] ? 1 : 0]) && colors[0] !== colors[1];
    if (n === 1)
      return [
        /^[a-zA-Z]{2,3}$/.test(label) && s.every((v) => hasScreen(v, label.toUpperCase())),
        text,
        on(1) && off(end) && colored && colors[1] !== 0x07e0 && colors[0] !== 0xf800
      ];
    if (n === 2)
      return [
        off(0) && hasScreen(s[0], '0') && on(1) && hasScreen(s[1], '1'),
        on(1) && [2, 3].every((i) => on(i) && hasScreen(s[i], '1')),
        on(3) && off(4) && hasScreen(s[4], '2')
      ];
    return [
      off(0) && on(1) && on(2),
      on(2) && off(3),
      text && colored,
      s.every((v, i) => relay(v, states[i]) && hasScreen(v, i === 0 ? '0' : i === end ? '2' : '1'))
    ];
  }
  if (id === 'LV08') {
    if (n === 1)
      return ['NISKA RAZINA', 'NORMALNO', 'VISOKA RAZINA'].map(
        (word, i) => lines(s[i]).toUpperCase().includes(word) || hasText(screen(s[i]), word)
      );
    if (n === 2)
      return [0, 16, 8].map((v, i) => rows(s[i], 'P2').some((r) => r.length === 1 && near(r[0], v, 1.5)));
    const displays = s.slice(3).map((v) => screen(v)),
      offset = seed % 6;
    const ext = displays.map((d) => hasText(d, 'MIN') && hasText(d, 'MAX'));
    const pages = displays
      .map((d, i) => (ext[i] ? 'E' : hasText(d, 'RAZINA') ? 'M' : ''))
      .join('')
      .replace(/(.)\1+/g, '$1');
    return [
      displays.some((d) => hasText(d, 'RAZINA')),
      displays.some((d) => hasText(d, 'MIN') && hasText(d, String(990 + offset))),
      displays.some((d) => hasText(d, 'MAX') && hasText(d, String(1006 + offset))),
      pages.includes('EME') || pages.includes('MEM')
    ];
  }
  if (id === 'LV09') {
    if (n === 1) return [off(1) && on(2), on(2) && on(3), on(3) && off(4)];
    if (n === 2) return lightAverage(s);
    const delayed = (i: number) => s[i].readings.length > 0 && s[i].readings.every((r) => !r.relay);
    return [on(4), on(4) && delayed(1) && off(2), on(4) && delayed(1) && delayed(3), on(4) && off(5)];
  }
  if (id === 'LV10') {
    if (n === 1)
      return [
        off(0) && on(1) && /\b(ON|UKLJUCEN)\b/i.test(lines(s[1])),
        on(1) && on(2) && on(3),
        on(3) && off(4) && /\b(OFF|ISKLJUCEN)\b/i.test(lines(s[4]))
      ];
    if (n === 2)
      return [
        off(0) && on(1) && countIs(s[1], 1),
        on(1) &&
          on(2) &&
          on(3) &&
          countIs(s[1], 1) &&
          s.slice(2, 4).every((v) => rows(v, 'P2').every((r) => r.length === 1 && r[0] === 1)),
        on(3) && off(4) && countIs(s[4], 2)
      ];
    const active = off(0) && s[1].readings.some((r) => r.t < 650 && r.relay);
    const shut = s[3].readings.find((r) => !r.relay);
    return [active, active && on(1), on(1) && on(2), on(2) && !!shut && near(shut.t, 8750, 270) && off(3)];
  }
  if (id === 'LV11') {
    if (n === 1) return [off(1) && on(2), on(2) && on(3) && on(4), on(4) && off(5) && off(6)];
    if (n === 2)
      return [
        off(1) && on(2) && countIs(s[2], 1),
        on(3) && on(4) && off(5) && [3, 4, 5].every((i) => countIs(s[i], 1)),
        off(6) && on(7) && countIs(s[7], 2)
      ];
    const tripped = on(1) && off(2);
    return [
      off(0) && on(1),
      tripped,
      tripped && /\bKVAR\b/i.test(s.slice(2).map(lines).join(' ')),
      tripped && off(3) && off(4)
    ];
  }
  if (id === 'LV12') {
    const digits = (i: number) => last(s[i])?.digits;
    if (n === 1) {
      const log = s.map(lines).join('\n');
      return [
        off(0) && on(1) && on(2),
        on(2) && off(3) && digits(3) === '0000',
        on(1) &&
          off(3) &&
          (log.match(/\bRAD\b/gi) ?? []).length === 1 &&
          (log.match(/\bGOTOVO\b/gi) ?? []).length === 1
      ];
    }
    if (n === 2)
      return [
        off(0) && on(1) && on(2),
        on(2) && off(3) && off(4),
        on(2) && off(3) && digits(3) === '0000' && digits(4) === '0000' && on(5)
      ];
    const pause = on(2) && off(3) && off(4),
      held = Number(digits(2)) > 0 && digits(2) === digits(4);
    return [
      on(1) && pause,
      pause && held,
      pause && on(5) && held && digits(4) === digits(5),
      on(6) && off(7) && digits(7) === '0000'
    ];
  }
  if (id === 'LV13') {
    if (n === 1) return [off(1) && on(2), on(2) && on(3), on(3) && off(4) && on(5)];
    if (n === 2) {
      const stamps = s.map((v) =>
        v.lines.flatMap((l) => {
          const r = numbers(l.text, 'P2');
          return r ? [{ r, t: l.t }] : [];
        })
      );
      const count = (i: number, value: number) => stamps[i].at(-1)?.r[1] === value;
      return [
        stamps.every((v) => v.length >= 2 && v.every(({ r, t }) => near(r[0], t, 130))),
        off(1) && on(2) && on(3) && off(4) && [2, 3, 4].every((i) => count(i, 1)),
        off(4) && on(5) && count(5, 2)
      ];
    }
    return [
      on(0),
      on(0) && off(1),
      on(0) && off(1) && /\bZAKLJUCANO\b/i.test(lines(s[1])),
      on(0) && off(1) && off(2)
    ];
  }
  const status = (i: number, name: string, v: number) => hasValue(s[i], name, v);
  if (n === 1)
    return [
      !led(s[0]) && !led(s[4]) && [0, 4].every((i) => status(i, 'READY', 1)),
      [1, 2, 3].every((i) => status(i, 'READY', 0) && !led(s[i])) && status(0, 'READY', 1),
      led(s[5]) && status(5, 'READY', 0)
    ];
  if (n === 2) {
    const timed = !led(s[5]) && !led(s[6]) && led(s[7]);
    return [timed, led(s[7]) && [1, 2, 3, 4].every((i) => !led(s[i])), led(s[7]) && !led(s[8]) && !led(s[9])];
  }
  const tripped = led(s[1]) && !led(s[2]) && status(2, 'FAULTLATCHED', 1);
  return [
    tripped,
    tripped && [3, 4, 9].every((i) => !led(s[i]) && status(i, 'FAULTLATCHED', 1)),
    tripped && !led(s[6]) && status(6, 'FAULTLATCHED', 0) && !led(s[7]),
    tripped && !led(s[7]) && led(s[8]) && status(8, 'FAULTLATCHED', 0)
  ];
}
