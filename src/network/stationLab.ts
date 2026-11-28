import { maxActions, maxSteps, validAction, type Action } from './httpLab';
import { observedBlink } from './mqttLab';
import type { Project } from '../project/model';
import type { Stage } from '../grading/replay';

export type StationId = 'V4.4' | 'V4.5' | 'V4.6';
export const stationVersion = (key: string) => (/^(iot|us)\/V4\.[456]$/.test(key) ? 2 : 0);
export const stationProfile = (p: Project) => (p.language === 'micropython' ? 'mp-tcp-4' : 'cpp-mqtt-4');
export function stationExercise(p: Project): StationId | undefined {
  try {
    const k = JSON.parse(p.files['zbirka.json']);
    if (
      stationVersion(k.track + '/' + k.exercise) &&
      k.gradingVersion === 2 &&
      k.stationProfile === stationProfile(p)
    )
      return k.exercise;
  } catch {
    /* A frozen attempt can predate the network environment. */
  }
}
export const stationBuildPaths = (id: string) =>
  [...new Set([id.at(-1), '6', ...(id === 'V4.6' ? ['28'] : [])])].map(
    (v) => 'pokusi/station/pocetni-' + v + '.json',
  );
type Effect = 'OPEN' | 'CLOSE' | 'AUTO' | 'FLY';
export type StationAction =
  | Extract<Action, { kind: 'input' }>
  | { kind: 'next' | 'stop' | 'sample' }
  | { kind: 'source'; sim: boolean }
  | { kind: 'delay'; ms: 0 | 3000 }
  | { kind: 'supervise'; on: boolean }
  | { kind: 'send'; effect: Effect };
export function validStationAction(a: any): a is StationAction {
  if (!a || typeof a !== 'object') return false;
  switch (a.kind) {
    case 'next':
    case 'stop':
    case 'sample':
      return true;
    case 'input':
      return validAction(a);
    case 'source':
      return typeof a.sim === 'boolean';
    case 'delay':
      return a.ms === 0 || a.ms === 3000;
    case 'supervise':
      return typeof a.on === 'boolean';
    case 'send':
      return ['OPEN', 'CLOSE', 'AUTO', 'FLY'].includes(a.effect);
    default:
      return false;
  }
}
export interface StationRecipe {
  version: 1;
  profile: ReturnType<typeof stationProfile>;
  exercise: StationId;
  boot: string;
  actions: StationAction[];
}
export function readStationRecipe(data: any, p: Project): StationRecipe | undefined {
  if (
    !data ||
    data.version !== 1 ||
    !stationExercise(p) ||
    data.exercise !== stationExercise(p) ||
    data.profile !== stationProfile(p) ||
    typeof data.boot !== 'string' ||
    !/^[a-f0-9]{16}$/.test(data.boot) ||
    !Array.isArray(data.actions) ||
    data.actions.length > maxActions ||
    !data.actions.every(validStationAction) ||
    data.actions.filter((a: StationAction) => a.kind === 'next').length > maxSteps
  )
    return;
  const stop = data.actions.findIndex((a: StationAction) => a.kind === 'stop');
  if (stop >= 0 && data.actions.slice(stop + 1).some((a: StationAction) => a.kind !== 'sample')) return;
  return data;
}
type Payload = Record<string, any>;
export interface Report {
  seq: number;
  ms: number;
  t: number | null;
  mode: string;
  open: boolean;
  memory: boolean;
  online: boolean;
  sim: boolean;
  alarm: string;
}
export interface Sample extends Report {
  verified: boolean;
  paired: boolean;
  pins: boolean;
  red: boolean;
  redWired: boolean;
  blink: boolean;
  led: boolean;
  at: number;
}
interface Ticket {
  id: number;
  effect: Effect;
  issued: number;
  sent?: number;
  ack?: number;
  reason?: string;
  mode?: string;
  open?: boolean;
  observed?: number;
  physical?: Sample;
  applied?: { at: number; seq: number; mode: string; open: boolean };
  prior?: number;
}
interface Delay {
  id: number;
  start: number;
  end?: number;
  ms: number;
  seq: number;
}
interface Pause {
  start: number;
  previous?: number;
  end?: number;
}
interface Wire {
  at: number;
  route: string;
  body: Payload;
}
export interface StationView {
  recipe: StationRecipe;
  time: number;
  steps: number;
  stopped: boolean;
  message: string;
  supervision: boolean;
  delay: 0 | 3000;
  sim: boolean;
  samples: Sample[];
  page?: Report;
  marks: number[];
  tickets: Ticket[];
  delays: Delay[];
  pauses: Pause[];
  wire: Wire[];
}
const actions: Effect[] = ['OPEN', 'CLOSE', 'AUTO', 'FLY'];
const status = (mode: number) => (mode === 3 ? 'AUTO' : 'MANUAL');
const same = (a: Report, b: Report) =>
  a.seq === b.seq &&
  a.ms === b.ms &&
  a.t === b.t &&
  a.sim === b.sim &&
  a.mode === b.mode &&
  a.open === b.open &&
  a.alarm === b.alarm &&
  a.online === b.online;
const reasons = ['ACCEPTED', 'BAD_ACTION', 'DUPLICATE', 'WRONG_SESSION', 'EXPIRED_LEASE', 'BAD_MEASUREMENT'];

export class StationLab {
  view: StationView;
  private clock = 0;
  private previousConversion = 0;
  private localAt = 0;
  private sampleFrame?: Stage['frame'];
  private matched = new Set<number>();
  private local?: Report;
  private received = new Map<number, Report>();
  private pending?: { request: Payload; due: number; reply: Payload; exchange: Delay };
  private queue: { body: Payload; due: number; exchange?: Delay }[] = [];
  private lastPacket?: Payload;
  private subscribed = false;
  private lease?: { id: number; epoch: number };
  private planned?: Ticket;
  private lastSource = 0;
  private nextId = 0;
  constructor(profile: StationRecipe['profile'], boot: string, exercise: StationId) {
    this.view = {
      recipe: { version: 1, profile, exercise, boot, actions: [] },
      steps: 0,
      time: 0,
      stopped: false,
      message: '',
      supervision: true,
      delay: 0,
      sim: false,
      samples: [],
      marks: [],
      tickets: [],
      delays: [],
      pauses: [],
      wire: [],
    };
  }
  at(ms: number) {
    this.clock = Math.floor(ms);
  }
  private get tcp() {
    return this.view.recipe.profile === 'mp-tcp-4';
  }
  private token(epoch: number) {
    return this.view.recipe.boot.slice(0, 8) + epoch.toString(16).padStart(8, '0');
  }
  private get identity() {
    return { device_id: 'u07', boot_id: this.view.recipe.boot };
  }
  private wire(route: string, body: Payload) {
    this.view.wire.push({ at: this.clock, route, body });
    if (this.view.wire.length > 320) this.view.wire.shift();
  }
  private publish(topic: string, body: Payload) {
    this.wire('iot/u07/' + topic, body);
  }
  private report(
    seq: number,
    ms: number,
    milli: number,
    mode: number,
    open: number,
    memory: number,
    online: number,
    sim: number,
  ): Report {
    const t = milli === -1000000 ? null : milli / 1000;
    return {
      seq,
      ms,
      t,
      mode: status(mode),
      open: !!open,
      memory: !!memory,
      online: !!online,
      sim: !!sim,
      alarm: t === null ? 'UNKNOWN' : memory ? 'ON' : 'OFF',
    };
  }
  captureSampleFrame(frame: Stage['frame']) {
    this.sampleFrame = frame;
  }
  private receive(s: Report) {
    if (this.local && same(this.local, s)) this.matched.add(s.seq);
    this.received.set(s.seq, s);
    this.view.page = s;
    const local = this.view.samples.find((o) => o.seq === s.seq);
    if (local && !local.paired) local.paired = local.verified && same(local, s);
  }
  private sent(ticket: Ticket, fields: Payload) {
    ticket.sent = this.clock;
    return { type: 'command', ...this.identity, ...fields, cmd_id: ticket.id, command: ticket.effect };
  }
  private ack(body: Payload) {
    const ticket = this.view.tickets.find(
      (t) => t.id === body.cmd_id && t.sent !== undefined && t.ack === undefined,
    );
    if (!ticket || !['AUTO', 'MANUAL'].includes(body.mode) || !['OPEN', 'CLOSED'].includes(body.target))
      return;
    const reason = body.reason ?? body.result;
    if (
      typeof reason !== 'string' ||
      (body.accepted ?? body.command_status === 'ACCEPTED') !== (reason === 'ACCEPTED')
    )
      return;
    Object.assign(ticket, { ack: this.clock, reason, mode: body.mode, open: body.target === 'OPEN' });
  }
  private exchange(id: number, seq: number) {
    const e = { id, seq, start: this.clock, ms: this.view.delay };
    this.view.delays.push(e);
    return e;
  }
  readonly stationPort = {
    bootText: () => this.view.recipe.boot,
    source: () => Number(this.view.sim),
    local: (...args: Parameters<StationLab['report']>) => {
      this.localAt = this.clock;
      this.local = this.report(...args);
      return 1;
    },
    writeLine: (line: string) => {
      if (!this.tcp || this.pending || typeof line !== 'string' || line.length > 4096 || !line.endsWith('\n'))
        return 0;
      let b: Payload;
      try {
        b = JSON.parse(line);
      } catch {
        return 0;
      }
      if (
        b.type !== 'telemetry' ||
        b.boot_id !== this.view.recipe.boot ||
        b.device_id !== 'u07' ||
        !Number.isInteger(b.sequence)
      )
        return 0;
      this.wire('TCP → 8765 · JSON + LF', b);
      this.receive({
        seq: b.sequence,
        ms: b.attempt_time_ms,
        t: b.temperature_c,
        mode: b.mode,
        open: b.target === 'OPEN',
        memory: b.alarm_state === 'ON',
        online: b.communication_state === 'ONLINE',
        sim: b.source === 'SIMULACIJA',
        alarm: b.alarm_state,
      });
      if (b.ack) this.ack(b.ack);
      const id = { ...this.identity, sequence: b.sequence },
        e = this.exchange(b.sequence, b.sequence);
      const reply =
        this.view.supervision && this.planned
          ? this.sent(this.planned, id)
          : { ...id, type: this.view.supervision ? 'no_command' : 'app_paused' };
      this.planned = undefined;
      this.pending = { request: b, due: this.clock + e.ms, reply, exchange: e };
      return 1;
    },
    readLine: () => {
      const p = this.pending;
      if (!this.tcp || !p || p.due > this.clock) return '';
      this.pending = undefined;
      p.exchange.end = this.clock;
      this.wire('TCP ← 8765 · JSON + LF', p.reply);
      return JSON.stringify(p.reply) + '\n';
    },
    subscribe: () => {
      this.subscribed = true;
      this.wire('SUB iot/u07/command', { device_id: 'u07' });
      return 1;
    },
    telemetry: (...args: Parameters<StationLab['report']>) => {
      if (this.tcp) return 0;
      const s = this.report(...args);
      this.publish('telemetry', {
        type: 'telemetry',
        ...this.identity,
        sequence: s.seq,
        completed_at_ms: s.ms,
        source: s.sim ? 'SIMULACIJA' : 'SENZOR',
        temperature_c: s.t,
        usable: s.t !== null,
        mode: s.mode,
        target: s.open ? 'OPEN' : 'CLOSED',
        communication_state: s.online ? 'ONLINE' : 'OFFLINE',
        alarm: s.alarm.toLowerCase(),
        physical_state: 'UNKNOWN',
      });
      this.publish('alarm', {
        type: 'alarm',
        ...this.identity,
        alarm: s.alarm.toLowerCase(),
        memory: s.memory,
      });
      this.receive(s);
      return 1;
    },
    lease: (id: number, epoch: number, last: number) => {
      if (this.tcp) return 0;
      this.lease = { id, epoch };
      const body = { ...this.identity, lease_id: id, session_token: this.token(epoch) };
      this.publish('state', { type: 'lease', ...body, last_cmd_id: last });
      if (this.view.supervision && this.subscribed)
        this.queue.push({ due: this.clock, body: { type: 'lease_ack', ...body } });
      return 1;
    },
    probe: (id: number) => {
      if (this.tcp) return 0;
      const body = { ...this.identity, probe_id: id };
      this.publish('state', { type: 'probe', ...body });
      if (this.view.supervision && this.subscribed) {
        const e = this.exchange(id, this.local?.seq ?? 0);
        this.queue.push({ due: this.clock + e.ms, body: { type: 'probe_reply', ...body }, exchange: e });
      }
      return 1;
    },
    read: () => {
      const i = this.queue.findIndex((p) => p.due <= this.clock);
      if (this.tcp || !this.subscribed || i < 0) return 0;
      const [p] = this.queue.splice(i, 1);
      if (p.body.device_id !== 'u07' || p.body.boot_id !== this.view.recipe.boot) return 0;
      this.lastPacket = p.body;
      if (p.exchange) p.exchange.end = this.clock;
      this.publish('command', p.body);
      return p.body.type === 'lease_ack' ? 1 : p.body.type === 'probe_reply' ? 2 : 3;
    },
    field: (i: number) => {
      const b = this.lastPacket;
      return b
        ? Number(
            [
              b.cmd_id ?? b.probe_id ?? 0,
              b.lease_id ?? 0,
              parseInt((b.session_token ?? '00000000').slice(-8), 16),
              actions.indexOf(b.command) + 1,
            ][i] ?? 0,
          )
        : 0;
    },
    applied: (id: number, mode: number, open: number) => {
      const t = this.view.tickets.find((t) => t.id === id && t.sent !== undefined && t.applied === undefined);
      if (t && this.local)
        t.applied = { at: this.clock, seq: this.local.seq, mode: status(mode), open: !!open };
      return 1;
    },
    result: (id: number, r: number, mode: number, open: number) => {
      if (this.tcp) return 0;
      this.stationPort.applied(id, mode, open);
      const body = {
        type: 'state',
        ...this.identity,
        cmd_id: id,
        result: reasons[r] ?? 'ERROR',
        command_status: r === 0 ? 'ACCEPTED' : 'REJECTED',
        mode: status(mode),
        target: open ? 'OPEN' : 'CLOSED',
        physical_state: 'UNKNOWN',
      };
      this.publish('state', body);
      this.ack(body);
      return 1;
    },
  };
  act(a: StationAction) {
    const v = this.view;
    if (
      !validStationAction(a) ||
      v.recipe.actions.length >= maxActions ||
      (v.stopped && a.kind !== 'sample') ||
      (a.kind === 'next' && v.steps >= maxSteps)
    )
      return false;
    v.recipe.actions.push(a);
    switch (a.kind) {
      case 'next':
        v.steps++;
        break;
      case 'stop':
        v.stopped = true;
        break;
      case 'input':
        break;
      case 'sample': {
        const s = v.samples.find((o) => o.seq === v.page?.seq && o.paired && o.t !== null);
        if (s && !v.marks.includes(s.seq)) {
          v.marks.push(s.seq);
          v.message = 'Označen je uzorak ' + s.seq + '.';
        } else v.message = 'Pričekaj novi valjani uzorak s istim brojem na pločici i stranici.';
        break;
      }
      case 'source':
        if (a.sim !== v.sim) {
          v.sim = a.sim;
          this.lastSource = this.clock;
        }
        break;
      case 'delay':
        v.delay = a.ms;
        break;
      case 'supervise': {
        if (v.supervision === a.on) break;
        v.supervision = a.on;
        this.queue = [];
        this.planned = undefined;
        if (this.pending)
          this.pending.reply = {
            ...this.identity,
            sequence: this.pending.request.sequence,
            type: a.on ? 'no_command' : 'app_paused',
          };
        if (!a.on) v.pauses.push({ start: this.clock, previous: v.samples.at(-1)?.seq });
        else if (v.pauses.length) v.pauses.at(-1)!.end = this.clock;
        break;
      }
      case 'send': {
        if (
          !v.supervision ||
          !v.page?.online ||
          this.planned ||
          v.tickets.some((t) => t.ack === undefined && t.issued > (v.pauses.at(-1)?.start ?? -1))
        )
          break;
        const t: Ticket = {
          id: ++this.nextId,
          effect: a.effect,
          issued: this.clock,
          prior: v.samples.at(-1)?.seq,
        };
        v.tickets.push(t);
        const route = this.tcp ? '/action' : '/api/action';
        const action = a.effect === 'FLY' ? (this.tcp ? 'INVALID' : 'test_unknown_action') : a.effect;
        this.wire('Preglednik → POST ' + route, { device: 'u07', action });
        this.wire('Postaja ← HTTP 200', { message: 'Radnja zaprimljena', request_id: t.id });
        if (this.tcp) this.planned = t;
        else if (this.lease && this.subscribed)
          this.queue.push({
            due: this.clock,
            body: this.sent(t, { lease_id: this.lease.id, session_token: this.token(this.lease.epoch) }),
          });
        break;
      }
    }
    return true;
  }
  finish(stage: Stage) {
    const v = this.view,
      s = this.local,
      f = this.sampleFrame;
    v.time = this.clock;
    if (!s || !f || v.samples.at(-1)?.seq === s.seq) return;
    const bus = Object.values(f.oneWireDevices ?? {})[0],
      sensor = bus?.readings?.at(-1);
    const conversion = !!(
      bus?.powered &&
      sensor?.valid &&
      !sensor.busy &&
      sensor.sample > this.previousConversion &&
      s.t !== null &&
      Math.abs(sensor.temperature - s.t) < 0.013
    );
    if (sensor?.valid) this.previousConversion = Math.max(this.previousConversion, sensor.sample);
    const expected = [26, 27, 30, null, 29, 28];
    // Source changes are consumed at the beginning of a board loop. The first SIM sample anchors its own clock.
    const first = v.samples.find((o) => o.sim && o.ms >= this.lastSource);
    const simElapsed = s.ms - (first?.ms ?? s.ms);
    const serial = stage.lines.some((l) => l.text.startsWith('LOCAL_UPDATED ' + s.seq + ' ' + s.ms + ' '));
    const verified =
      serial &&
      Math.abs(this.localAt - s.ms) <= 25 &&
      s.sim === v.sim &&
      (s.sim
        ? s.t === expected[Math.min(5, Math.floor(simElapsed / 8000))]
        : conversion ||
          (s.t === null && !!bus && (!bus.powered || ['crc', 'disconnected'].includes(bus.fault))));
    const led = f.leds.led21?.currentMa,
      red = f.leds.led47?.currentMa;
    const o: Sample = {
      ...s,
      at: this.clock,
      verified,
      paired: verified && this.matched.has(s.seq),
      led: (led ?? 0) > 0.35,
      pins: led !== undefined && f.gpios['21']?.mode === 'OUT' && (s.open ? led > 0.35 : led < 0.05),
      redWired: red !== undefined && f.gpios['47']?.mode === 'OUT',
      red: (red ?? 0) > 0.35,
      blink: observedBlink(stage),
    };
    v.samples.push(o);
    for (const t of v.tickets) {
      const e = t.applied;
      if (e && e.seq === s.seq && o.verified && led !== undefined && f.gpios['21']?.mode === 'OUT') {
        const reading = stage.readings.find(
          (r) => r.t >= e.at + 5 && r.t <= this.clock && (e.open ? r.led > 0.35 : r.led < 0.05),
        );
        if (reading) {
          const effect = { ...o, mode: e.mode, open: e.open };
          const report = this.received.get(s.seq);
          t.physical = {
            ...effect,
            paired: o.paired || !!(report && same(effect, report)),
            led: reading.led > 0.35,
            pins: true,
            red: reading.alarmLed === true,
          };
        }
      }
      if (
        t.ack !== undefined &&
        e &&
        t.physical &&
        t.physical.paired &&
        t.mode === e.mode &&
        t.open === e.open
      ) {
        t.observed = e.seq;
        continue;
      }
      if (
        t.ack === undefined ||
        t.observed !== undefined ||
        !o.paired ||
        !o.pins ||
        o.t === null ||
        o.ms < (t.sent ?? Infinity) ||
        t.prior === o.seq ||
        o.mode !== t.mode ||
        o.open !== t.open
      )
        continue;
      t.observed = o.seq;
    }
  }
}
