import type { Project } from '../project/model';
import type { Stage } from '../grading/replay';
import { maxActions, maxSteps, validAction, type Action } from './httpLab';

export const mqttIds = ['V2.3', 'V2.S', 'V2.4', 'V2.5', 'V2.6'] as const;
export type MqttId = (typeof mqttIds)[number];
export const mqttVersion = (key: string) =>
  key === 'iot/V2.3' ? 3 : /^(?:iot\/V2\.[S456]|us\/V2\.S)$/.test(key) ? 2 : 0;
export const mqttProfile = (p: Project) => (p.language === 'micropython' ? 'mp-mqtt-1' : 'cpp-mqtt-1');
type Profile = ReturnType<typeof mqttProfile>;
export function mqttExercise(p: Project): MqttId | undefined {
  try {
    const k = JSON.parse(p.files['zbirka.json']);
    const version = mqttVersion(k.track + '/' + k.exercise);
    if (version && k.gradingVersion === version && k.mqttProfile === mqttProfile(p)) return k.exercise;
  } catch {
    /* Historical assignments use their original transport. */
  }
}
export function isMqttProject(p: Project) {
  const id = mqttExercise(p);
  return !!id && (id !== 'V2.3' || JSON.parse(p.files['zbirka.json']).networkMode === 'mqtt');
}
const effects = ['OPEN', 'CLOSE', 'AUTO', 'DUPLICATE', 'EXPIRED', 'UNKNOWN'] as const;
export type Effect = (typeof effects)[number];
export type MqttAction =
  | Extract<Action, { kind: 'input' }>
  | { kind: 'next' | 'stop' | 'sample' }
  | { kind: 'visit'; url: string }
  | { kind: 'watch'; device: string }
  | { kind: 'send'; effect: Effect }
  | { kind: 'supervise' | 'broker'; on: boolean }
  | { kind: 'select'; line: number };
export function validMqttAction(a: any): a is MqttAction {
  if (!a) return false;
  switch (a.kind) {
    case 'next':
    case 'stop':
    case 'sample':
      return true;
    case 'visit':
      return typeof a.url === 'string' && a.url.length <= 160;
    case 'watch':
      return typeof a.device === 'string' && /^[a-zA-Z0-9_-]{0,24}$/.test(a.device);
    case 'select':
      return Number.isSafeInteger(a.line) && a.line > 0 && a.line < 10000;
    case 'broker':
    case 'supervise':
      return typeof a.on === 'boolean';
    case 'send':
      return effects.includes(a.effect);
    case 'input':
      return validAction(a);
    default:
      return false;
  }
}
export interface MqttRecipe {
  version: 1;
  profile: Profile;
  exercise: MqttId;
  boot: string;
  actions: MqttAction[];
}
export function readMqttRecipe(data: any, p: Project): MqttRecipe | undefined {
  if (
    !data ||
    data.version !== 1 ||
    !mqttExercise(p) ||
    data.exercise !== mqttExercise(p) ||
    data.profile !== mqttProfile(p) ||
    typeof data.boot !== 'string' ||
    !/^[a-f0-9]{16}$/.test(data.boot) ||
    !Array.isArray(data.actions) ||
    data.actions.length > maxActions ||
    !data.actions.every(validMqttAction) ||
    data.actions.filter((a: MqttAction) => a.kind === 'next').length > maxSteps
  )
    return;
  const stop = data.actions.findIndex((a: MqttAction) => a.kind === 'stop');
  if (stop >= 0 && data.actions.slice(stop + 1).some((a: MqttAction) => a.kind === 'next')) return;
  return data;
}

const names = ['HEARTBEAT', 'OPEN', 'CLOSE', 'AUTO', 'NEPOZNATO'];
const topics = ['', 'state', 'command', 'ack'];
export const mqttBase = (profile: Profile) => (profile === 'mp-mqtt-1' ? 'skola/iot/' : 'iot/') + 'u07/';
export const monitorAddress = 'http://postaja.lab:8081/';
const reasons = {
  'mp-mqtt-1': [
    'PRIHVACENO',
    'ODBIJENO_DUPLIKAT',
    'ODBIJENO_STAROST',
    'ODBIJENO_NAREDBA',
    'ODBIJENO_IDENTITET',
    'ODBIJENO_MJERENJE_ILI_VEZA',
  ],
  'cpp-mqtt-1': [
    'OK',
    'DUPLICATE_OR_OLD_ID',
    'EXPIRED_CHALLENGE',
    'BAD_ACTION',
    'WRONG_SESSION',
    'APP_OFFLINE',
    'INVALID_MEASUREMENT',
  ],
};
type Packet = { action: number; id: number; seq: number; session: number; line?: number };
type Payload = Record<string, string | boolean | number | null>;
type Actor = 'ESP32' | 'Nadzorna aplikacija';
export interface Exchange {
  n: number;
  time: number;
  verb: 'SUBSCRIBE' | 'PUBLISH';
  topic: string;
  sender: Actor;
  receiver?: Actor;
  body: Payload;
}
export interface State {
  sampleSeq: number;
  sampleTime: number;
  sampleValue: number | null;
  alarmMemory: boolean;
  seq: number;
  time: number;
  t: number | null;
  online: boolean;
  mode: string;
  open: boolean;
  alarm: string;
  session: number;
}
export interface Observation extends State {
  paired: boolean;
  autoCorrect: boolean;
  alarmConnected: boolean;
  pins: boolean;
  led: boolean;
  pulse: number | null;
  alarmLed: boolean;
  blink: boolean;
  fault: boolean;
  at: number;
}
export interface Ticket {
  id: number;
  name: string;
  effect: Effect;
  issued: number;
  session: number;
  seq: number;
  commandLine?: number;
  ackLine?: number;
  ackAt?: number;
  reason?: string;
  accepted?: boolean;
  mode?: string;
  open?: boolean;
  measured?: boolean;
  reference?: Observation;
  prior?: Observation;
}
interface Pause {
  start: number;
  previous?: Observation;
  missed?: Observation;
  resumed?: number;
  recovery?: Observation;
  interrupted?: boolean;
}
export interface MqttView {
  recipe: MqttRecipe;
  time: number;
  steps: number;
  stopped: boolean;
  page: boolean;
  broker: boolean;
  supervision: boolean;
  device: string;
  message: string;
  topics: string[];
  traffic: Exchange[];
  tickets: Ticket[];
  state?: State;
  local?: Observation;
  observations: Observation[];
  marks: number[];
  selected: number[];
  pauses: Pause[];
  other?: { seq: number; newSeq?: number; restored?: boolean };
}

export function observedBlink(stage: Stage) {
  let previous: boolean | undefined,
    edge: number | undefined,
    periods = 0;
  for (const sample of stage.readings) {
    if (previous !== undefined && sample.alarmLed !== previous) {
      const gap = edge === undefined ? 0 : sample.t - edge;
      periods = gap >= 165 && gap <= 335 ? periods + 1 : 0;
      if (periods >= 2) return true;
      edge = sample.t;
    }
    previous = sample.alarmLed;
  }
  return false;
}

export class MqttLab {
  view: MqttView;
  private queue: Packet[] = [];
  private current?: Packet;
  private delayed?: { due: number; payload: Packet; ticket: Ticket };
  private lastCommand?: Packet;
  private nextId = 0;
  private nextLine = 0;
  private conversion = 0;
  private autoOpen = false;
  private previousReport?: State;
  private reportAt = 0;
  private issuedChallenge = 0;
  private subscribed = false;
  private base: string;
  private previousEffect: number | undefined;
  constructor(profile: Profile, boot: string, exercise: MqttId) {
    this.base = mqttBase(profile);
    this.view = {
      recipe: { version: 1, profile, boot, exercise, actions: [] },
      time: 0,
      steps: 0,
      stopped: false,
      page: true,
      broker: true,
      supervision: true,
      device: 'u07',
      topics: [],
      traffic: [],
      tickets: [],
      observations: [],
      marks: [],
      selected: [],
      pauses: [],
      message: 'Pomakni sat za prvo mjerenje uređaja u07.',
    };
    this.subscribeMonitor();
  }
  private record(verb: Exchange['verb'], code: number, sender: Actor, body: Payload, receiver?: Actor) {
    const v = this.view;
    if (v.traffic.length >= 768) v.traffic.shift();
    const row = {
      n: ++this.nextLine,
      time: v.time,
      verb,
      topic: this.base + topics[code],
      sender,
      receiver,
      body,
    };
    v.traffic.push(row);
    return row.n;
  }
  private subscribeMonitor() {
    for (const code of [1, 3]) this.record('SUBSCRIBE', code, 'Nadzorna aplikacija', {});
  }
  private identity(ses: number, seq: number): Payload {
    // A fresh epoch gives the board and monitor a different session after supervision expires.
    const boot = this.view.recipe.boot,
      session = boot.slice(0, 8) + '-' + ses;
    return this.view.recipe.profile === 'mp-mqtt-1'
      ? { device: 'u07', boot, session, request: seq }
      : { device: 'u07', boot_id: boot, session_token: session, challenge: 'q' + seq };
  }
  private deliver(p: Packet, t?: Ticket) {
    const v = this.view;
    if (!v.broker) return;
    const cpp = v.recipe.profile === 'cpp-mqtt-1';
    const body: Payload = { ...this.identity(p.session, p.seq), type: p.action ? 'command' : 'heartbeat' };
    if (p.action) {
      Object.assign(body, { cmd_id: p.id, command: names[p.action] });
      if (cpp) body.ttl_ms = 6000;
    }
    const n = this.record('PUBLISH', 2, 'Nadzorna aplikacija', body, this.subscribed ? 'ESP32' : undefined);
    p.line = n;
    if (t) t.commandLine = n;
    if (this.subscribed && this.queue.length < 64) this.queue.push(p);
  }
  at(ms: number) {
    this.view.time = Math.floor(ms);
    if (this.delayed && ms >= this.delayed.due) {
      const d = this.delayed;
      this.delayed = undefined;
      if (this.view.supervision && d.payload.session === this.view.state?.session)
        this.deliver(d.payload, d.ticket);
    }
  }
  readonly mqttPort = {
    boot: (i: number) => parseInt(this.view.recipe.boot.slice((i & 3) * 4, (i & 3) * 4 + 4), 16),
    subscribe: (topic: number) => {
      if (!this.view.broker || topic !== 2) return 0;
      if (!this.subscribed) {
        this.subscribed = true;
        this.view.topics = [this.base + topics[2]];
        this.record('SUBSCRIBE', 2, 'ESP32', {});
      }
      return 1;
    },
    state: (
      topic: number,
      seq: number,
      time: number,
      milli: number,
      mode: number,
      open: number,
      alarm: number,
      online: number,
      session: number,
      sampleSeq: number,
      sampleTime: number,
      sampleMilli: number,
      memory: number,
    ) => {
      const v = this.view;
      if (
        !Number.isSafeInteger(sampleSeq) ||
        sampleSeq < 0 ||
        sampleTime > time ||
        ![0, 1].includes(memory) ||
        topic !== 1 ||
        !v.broker ||
        !Number.isSafeInteger(seq) ||
        seq < 1 ||
        time < 0 ||
        time > v.time + 10 ||
        ![1, 2, 3].includes(mode) ||
        ![-1, 0, 1].includes(alarm) ||
        session < 1
      )
        return 0;
      const s: State = {
        seq,
        time,
        sampleSeq,
        sampleTime,
        sampleValue: sampleMilli === -1000000 ? null : sampleMilli / 1000,
        alarmMemory: memory === 1,
        t: milli === -1000000 ? null : milli / 1000,
        mode: mode === 3 ? 'AUTO' : 'MANUAL',
        open: !!open,
        alarm: alarm < 0 ? 'UNKNOWN' : alarm ? 'ON' : 'OFF',
        online: !!online,
        session,
      };
      const common = {
        ...this.identity(session, seq),
        type: 'state',
        sample_seq: sampleSeq,
        sample_time_ms: sampleTime,
        sample_value: s.sampleValue,
        attempt_time_ms: time,
        alarm_memory: s.alarmMemory,
        mode: s.mode,
        target: s.open ? 'OPEN' : 'CLOSED',
        alarm: s.alarm,
        physical_state: 'UNKNOWN',
      };
      const fields: Payload =
        v.recipe.profile === 'mp-mqtt-1'
          ? {
              t_ms: time,
              temp_c: s.t,
              communication_state: s.online ? 'ONLINE' : 'OFFLINE',
              valid: s.t !== null,
            }
          : {
              attempt_status: s.t === null ? 'INVALID' : 'VALID',
              app_online: s.online,
              reading_status: s.t === null ? 'INVALID' : 'VALID',
            };
      this.record('PUBLISH', 1, 'ESP32', { ...common, ...fields }, 'Nadzorna aplikacija');
      if (v.state && session !== v.state.session) {
        this.lastCommand = undefined;
        this.issuedChallenge = 0;
      }
      v.state = s;
      this.previousReport = s;
      this.reportAt = v.time;
      if (v.supervision) this.deliver({ action: 0, id: 0, seq, session });
      return 1;
    },
    read: () => {
      this.current = this.queue.shift();
      return Number(!!this.current);
    },
    field: (i: number) =>
      this.current
        ? ([this.current.action, this.current.id, this.current.seq, this.current.session][i] ?? 0)
        : 0,
    ack: (
      topic: number,
      id: number,
      action: number,
      reason: number,
      session: number,
      mode: number,
      open: number,
    ) => {
      const v = this.view,
        p = this.current;
      if (
        !v.broker ||
        topic !== 3 ||
        !p ||
        !p.action ||
        id !== p.id ||
        action !== p.action ||
        session !== p.session ||
        !Object.hasOwn(reasons[v.recipe.profile], reason)
      )
        return 0;
      const t = v.tickets.find(
        (t) =>
          t.commandLine === p.line &&
          t.ackLine === undefined &&
          t.id === id &&
          t.session === session &&
          t.name === names[action],
      );
      if (!t) return 0;
      t.reason = reasons[v.recipe.profile][reason];
      t.accepted = reason === 0;
      t.mode = mode === 3 ? 'AUTO' : 'MANUAL';
      t.open = !!open;
      const { request, ...identity } = this.identity(session, p.seq);
      const body: Payload = {
        ...identity,
        cmd_id: id,
        accepted: t.accepted,
        reason: t.reason,
        command_status: t.accepted ? 'ACCEPTED' : 'REJECTED',
      };
      if (v.recipe.profile === 'mp-mqtt-1') body.request = request;
      else {
        delete body.challenge;
        Object.assign(body, { type: 'ack', mode: t.mode, target: t.open ? 'OPEN' : 'CLOSED' });
      }
      t.ackAt = v.time;
      t.ackLine = this.record('PUBLISH', 3, 'ESP32', body, 'Nadzorna aplikacija');
      return 1;
    },
  };
  private command(effect: Effect) {
    const v = this.view,
      s = v.state;
    if (
      !v.page ||
      !v.broker ||
      v.device !== 'u07' ||
      !s?.online ||
      !v.supervision ||
      v.time - s.time > 6000
    ) {
      v.message = 'Pričekaj ONLINE za u07 uz aktivan broker i nadzor.';
      return;
    }
    const repeat = effect === 'DUPLICATE';
    if (repeat && !this.lastCommand) {
      v.message = 'Najprije pošalji svoju naredbu.';
      return;
    }
    if (!repeat && this.issuedChallenge === s.seq) {
      v.message = 'Za novu naredbu pomakni sat do sljedeće objave.';
      return;
    }
    if (this.delayed) {
      v.message = 'U tijeku je pokus odgođene dostave. Pomakni sat.';
      return;
    }
    const p = repeat
      ? { ...this.lastCommand! }
      : {
          id: ++this.nextId,
          action: effect === 'EXPIRED' ? 1 : effect === 'UNKNOWN' ? 4 : names.indexOf(effect),
          seq: s.seq,
          session: s.session,
        };
    const ticket: Ticket = {
      id: p.id,
      name: names[p.action],
      effect,
      issued: v.time,
      session: p.session,
      seq: p.seq,
      prior: v.local,
    };
    v.tickets.push(ticket);
    if (!repeat) {
      this.lastCommand = p;
      this.issuedChallenge = s.seq;
    }
    if (effect === 'EXPIRED') this.delayed = { due: v.time + 6500, payload: p, ticket };
    else this.deliver(p, ticket);
    v.message =
      effect === 'EXPIRED'
        ? 'Dostava je zakazana za 6,5 s. Nadzor i mjerenja nastavljaju se.'
        : 'Naredba je poslana. Pomakni sat i pronađi ACK pločice.';
  }
  act(a: MqttAction) {
    const v = this.view;
    if (
      !validMqttAction(a) ||
      v.recipe.actions.length >= maxActions ||
      (a.kind === 'next' && (v.stopped || v.steps >= maxSteps))
    )
      return false;
    v.recipe.actions.push({ ...a });
    switch (a.kind) {
      case 'next':
        v.steps++;
        break;
      case 'stop':
        v.stopped = true;
        v.message = 'Pločica je zaustavljena.';
        break;
      case 'visit': {
        try {
          const u = new URL(a.url);
          const service = u.protocol === 'http:' && u.hostname === 'postaja.lab' && u.port === '8081';
          v.page = service && u.pathname === '/';
          v.message = v.page
            ? 'Nadzorna stranica je otvorena.'
            : service
              ? 'HTTP 404 · Putanja nije pronađena.'
              : 'Na toj adresi nema nadzorne usluge.';
        } catch {
          v.page = false;
          v.message = 'Provjeri adresu nadzorne stranice.';
        }
        break;
      }
      case 'watch':
        if (v.device === 'u07' && a.device !== 'u07' && v.local) v.other = { seq: v.local.seq };
        if (a.device === 'u07' && v.other?.newSeq && v.state?.seq === v.local?.seq) v.other.restored = true;
        v.device = a.device;
        break;
      case 'send':
        this.command(a.effect);
        break;
      case 'sample':
        if (
          v.page &&
          v.device === 'u07' &&
          v.broker &&
          v.local?.paired &&
          v.local.seq === v.state?.seq &&
          !v.marks.includes(v.local.seq)
        ) {
          v.marks.push(v.local.seq);
          v.message = 'Označen je isti lokalni i mrežni uzorak.';
        } else v.message = 'Za dokaz treba novi, valjani uzorak u oba prikaza.';
        break;
      case 'select': {
        const t = v.tickets.find((t) => t.ackLine === a.line && t.commandLine && t.ackLine > t.commandLine);
        if (t && !v.selected.includes(a.line)) {
          v.selected.push(a.line);
          v.message = 'Označeni su naredba i ACK s istim cmd_id.';
        }
        break;
      }
      case 'supervise':
        if (v.device !== 'u07' || !v.broker || a.on === v.supervision) break;
        v.supervision = a.on;
        this.lastCommand = undefined;
        this.delayed = undefined;
        if (!a.on) {
          v.pauses.push({ start: v.time, previous: v.local });
          this.previousEffect = v.tickets.length;
        } else if (v.pauses.length) v.pauses[v.pauses.length - 1].resumed = v.time;
        break;
      case 'broker':
        if (a.on === v.broker) break;
        v.broker = a.on;
        const pause = v.pauses.at(-1);
        if (!a.on && pause && !pause.recovery) pause.interrupted = true;
        this.queue = [];
        this.delayed = undefined;
        this.subscribed = false;
        v.topics = [];
        this.lastCommand = undefined;
        if (a.on) this.subscribeMonitor();
        break;
      case 'input':
        break;
    }
    return true;
  }
  finish(stage: Stage) {
    const v = this.view,
      frame = stage.frame;
    const row = stage.lines
      .map((l) =>
        /^device=(\w+) boot=([\da-f]{16}) seq=(\d+) t_ms=(\d+) T_C=(\S+) sample_seq=(\d+)$/.exec(l.text),
      )
      .filter(Boolean)
      .at(-1);
    if (!row || !frame) return;
    const seq = Number(row[3]),
      time = Number(row[4]),
      value = Number(row[5]);
    const sensorDevice = Object.values(frame.oneWireDevices ?? {})[0];
    const sensor = sensorDevice?.powered ? sensorDevice.readings?.at(-1) : undefined;
    const fresh =
      Number.isFinite(value) &&
      !!sensor?.valid &&
      !sensor.busy &&
      sensor.sample > this.conversion &&
      Math.abs(sensor.temperature - value) < 0.013;
    if (sensor?.valid) this.conversion = Math.max(this.conversion, sensor.sample);
    const s = this.previousReport,
      current = s?.seq === seq && s.time === time && v.broker;
    const sampleSeq = Number(row[6]);
    const own = row[1] === 'u07' && row[2] === v.recipe.boot;
    const paired = !!(
      own &&
      current &&
      fresh &&
      s?.sampleSeq === sampleSeq &&
      s.sampleTime === time &&
      s.sampleValue === s.t &&
      s?.t != null &&
      Math.abs(s.t - value) < 0.013
    );
    const t = Number.isFinite(value) ? value : null;
    const fault = !!(
      own &&
      current &&
      t === null &&
      s?.t === null &&
      sensorDevice &&
      (!sensorDevice.powered || ['crc', 'disconnected'].includes(sensorDevice.fault))
    );
    const led = frame.leds.led21?.currentMa,
      red = frame.leds.led47?.currentMa;
    const servo = frame.servos?.servo,
      pulse = servo?.pulseUs ?? null;
    const state = s ?? {
      sampleSeq,
      sampleTime: 0,
      sampleValue: null,
      alarmMemory: false,
      seq,
      time,
      t,
      online: false,
      mode: '—',
      open: false,
      alarm: '—',
      session: 0,
    };
    if (fresh && t !== null) {
      if (t >= 27) this.autoOpen = true;
      else if (t <= 26) this.autoOpen = false;
    } else if (fault) this.autoOpen = false;
    const o: Observation = {
      ...state,
      sampleSeq,
      seq,
      time,
      t,
      paired,
      fault,
      at: v.time,
      autoCorrect: paired && state.open === this.autoOpen,
      alarmConnected: red !== undefined && frame.gpios['47']?.mode === 'OUT',
      led: (led ?? 0) > 0.35,
      alarmLed: (red ?? 0) > 0.35,
      pulse,
      pins: !!(
        current &&
        led !== undefined &&
        (state.open ? led > 0.35 : led < 0.05) &&
        (pulse === null || (!!servo?.powered && Math.abs(pulse - (state.open ? 2000 : 1000)) < 28))
      ),
      blink: observedBlink(stage),
    };
    v.local = o;
    v.observations.push(o);
    for (const ticket of v.tickets) {
      if (
        !ticket.ackLine ||
        this.reportAt < (ticket.ackAt ?? Infinity) ||
        ticket.reference ||
        !current ||
        o.session !== ticket.session ||
        o.seq <= ticket.seq
      )
        continue;
      ticket.reference = o;
      ticket.measured = o.paired && o.pins && o.mode === ticket.mode && o.open === ticket.open;
    }
    if (v.device !== 'u07' && v.other && own && seq > v.other.seq) v.other.newSeq = seq;
    const pause = v.pauses.at(-1);
    if (pause && v.broker && o.paired && o.pins && o.mode === 'AUTO') {
      if (!v.supervision && v.time - pause.start > 6000 && !o.online && o.seq > (pause.previous?.seq ?? 0))
        pause.missed ??= o;
      if (
        pause.missed &&
        pause.resumed !== undefined &&
        o.online &&
        v.supervision &&
        !pause.recovery &&
        this.previousEffect === v.tickets.length &&
        o.session !== pause.previous?.session
      )
        pause.recovery = o;
    }
  }
}
