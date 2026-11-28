import type { Project } from '../project/model';
import type { Stage } from '../grading/replay';

export const address = 'http://postaja.lab:8080/';
export const demoKey = 'UCIONICA';
export const commands = ['OPEN', 'CLOSE', 'AUTO'] as const;
export type Command = (typeof commands)[number];
export type Profile = 'mp-http-1' | 'cpp-http-1';
export const httpProfile = (p: Project): Profile =>
  p.language === 'micropython' ? 'mp-http-1' : 'cpp-http-1';
export const httpExercises = ['V2.1', 'V2.2', 'V2.3'] as const;
export type HttpExercise = (typeof httpExercises)[number];
export function isHttpExercise(id: string): id is HttpExercise {
  return httpExercises.some((item) => item === id);
}
export function httpExercise(p: Project): HttpExercise | undefined {
  try {
    const k = JSON.parse(p.files['zbirka.json']);
    if (
      k.track === 'iot' &&
      isHttpExercise(k.exercise) &&
      k.httpProfile === httpProfile(p) &&
      (k.gradingVersion === 2 || (k.exercise === 'V2.3' && k.gradingVersion === 3))
    )
      return k.exercise;
  } catch {
    /* Older projects have no network profile. */
  }
}
export function isHttpProject(p: Project) {
  return !!httpExercise(p) && JSON.parse(p.files['zbirka.json']).networkMode !== 'mqtt';
}
export type Action =
  | { kind: 'next' | 'refresh' | 'stop' | 'wait' }
  | { kind: 'open' | 'view'; value: string }
  | { kind: 'command'; command: Command; authorized: boolean }
  | { kind: 'mark'; boot: string; seq: number }
  | { kind: 'intervals'; first: number; second: number }
  | { kind: 'inspect'; line: number }
  | { kind: 'service'; on: boolean }
  | { kind: 'input'; temperature?: number; fault?: 'none' | 'disconnected' | 'crc' };
export interface Recipe {
  version: 1;
  exercise: HttpExercise;
  profile: Profile;
  boot: string;
  actions: Action[];
}
export const maxSteps = 48;
export const maxActions = 256;
export function validAction(v: any): v is Action {
  if (!v || typeof v !== 'object') return false;
  switch (v.kind) {
    case 'next':
    case 'refresh':
    case 'stop':
    case 'wait':
      return true;
    case 'open':
    case 'view':
      return typeof v.value === 'string' && v.value.length <= (v.kind === 'open' ? 160 : 32);
    case 'intervals':
      return [v.first, v.second].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 120000);
    case 'inspect':
      return Number.isSafeInteger(v.line) && v.line > 0 && v.line < 10000;
    case 'service':
      return typeof v.on === 'boolean';
    case 'command':
      return commands.includes(v.command) && typeof v.authorized === 'boolean';
    case 'mark':
      return /^[a-f0-9]{16}$/.test(v.boot) && Number.isSafeInteger(v.seq) && v.seq > 0;
    case 'input':
      return (
        (v.temperature !== undefined || v.fault !== undefined) &&
        (v.temperature === undefined ||
          (Number.isFinite(v.temperature) && v.temperature >= -55 && v.temperature <= 125)) &&
        (v.fault === undefined || ['none', 'disconnected', 'crc'].includes(v.fault))
      );
    default:
      return false;
  }
}
export function readRecipe(data: any, p: Project): Recipe | undefined {
  if (
    data?.version === 1 &&
    isHttpExercise(data.exercise) &&
    data.exercise === httpExercise(p) &&
    data.profile === httpProfile(p) &&
    typeof data.boot === 'string' &&
    /^[a-f0-9]{16}$/.test(data.boot) &&
    Array.isArray(data.actions) &&
    data.actions.length <= maxActions &&
    data.actions.every(validAction) &&
    data.actions.filter((a: Action) => a.kind === 'next').length <= maxSteps
  ) {
    const stop = data.actions.findIndex((a: Action) => a.kind === 'stop');
    if (
      data.actions.some(
        (a: Action, i: number) =>
          (a.kind === 'next' && stop >= 0 && i > stop) || (a.kind === 'wait' && (stop < 0 || i < stop)),
      )
    )
      return;
    return data;
  }
}
export interface Sample {
  device: string;
  boot: string;
  seq: number;
  time: number;
  temperature: number | null;
  valid: boolean;
  conversion?: number;
  observedAt?: number;
}
interface Report extends Sample {
  manual: boolean;
  open: boolean;
  ackId: number;
  action?: Command;
  accepted: boolean;
}
interface Ticket {
  id: number;
  command: Command;
  issued: number;
  delivered?: number;
  ack?: number;
  accepted?: boolean;
  processed?: boolean;
  outputs?: boolean;
  observedLed?: boolean;
  observedTarget?: string;
  observedPulse?: number | null;
  challenge: string;
}
type Body = Record<string, any>;
export interface Traffic {
  n: number;
  time: number;
  sender: 'ESP32' | 'Preglednik';
  method: string;
  path: string;
  status: number | null;
  request: Body;
  response: Body;
}
export interface HttpView {
  recipe: Recipe;
  time: number;
  steps: number;
  stopped: boolean;
  on: boolean;
  url: string;
  device: string;
  page: boolean;
  message: string;
  displayed?: Report;
  latest?: Report;
  lastSeen?: number;
  sampleSeen?: number;
  local?: Sample;
  marks: Sample[];
  pins?: { led: boolean; pulse: number | null };
  tickets: Ticket[];
  traffic: Traffic[];
  calculation?: { seq: number[]; first: number; second: number };
  repeatRefresh?: { seq: number; time: number };
  thermal?: { seq: number; temperature: number; open: boolean; led: boolean }[];
  inspected?: Traffic;
  otherDevice?: { device: string; previous: number; next: number; restored?: number };
}
export const newRecipe = (profile: Profile, boot: string, exercise: HttpExercise = 'V2.1'): Recipe => ({
  version: 1,
  exercise,
  profile,
  boot,
  actions: [],
});
export const tracePath = (path: string) => path.replace(/([?&]session=)[^&]+/g, '$1[…]');
export function publicFields(body: Body): Body {
  return JSON.parse(
    JSON.stringify(body, (key, value) =>
      /^(session|session_token|challenge|authorization|key)$/i.test(key) ? '[…]' : value,
    ),
  );
}
const states = { mp: '/api/state', cpp: '/ui/state' };
const missing = { error: 'Usluga na ovoj adresi i portu nije dostupna.' };

export class HttpLab {
  readonly view: HttpView;
  private readonly mp: boolean;
  private readonly session: string;
  private requestNo = 0;
  private lineNo = 0;
  private wireState?: Body;
  private posted?: Ticket;
  private autoOpen = false;
  private lastConversion = 0;
  private queue: Ticket[] = [];
  private lastRefresh = { seq: -1, count: 0 };
  constructor(profile: Profile, boot: string, exercise: HttpExercise = 'V2.1') {
    this.mp = profile === 'mp-http-1';
    this.session = boot.slice(8) + boot.slice(0, 8);
    this.view = {
      recipe: newRecipe(profile, boot, exercise),
      time: 0,
      steps: 0,
      stopped: false,
      on: true,
      url: '',
      device: 'u07',
      page: false,
      message: 'Otvori adresu sa svoje kartice uređaja.',
      marks: [],
      tickets: [],
      traffic: [],
    };
  }
  private get statePath() {
    return this.mp ? states.mp : states.cpp;
  }
  private get challenge() {
    return this.view.recipe.boot.slice(0, 8) + this.requestNo.toString(16).padStart(8, '0');
  }
  private record(
    sender: Traffic['sender'],
    method: string,
    path: string,
    status: number | null,
    request: Body,
    response: Body,
  ) {
    this.view.traffic.push({
      n: ++this.lineNo,
      time: this.view.time,
      sender,
      method,
      path,
      status,
      request,
      response,
    });
    if (this.view.traffic.length > 120) this.view.traffic.shift();
    return { status, body: response };
  }
  private request(
    sender: Traffic['sender'],
    method: string,
    url: string,
    body: Body = {},
    authorized = false,
  ) {
    const v = this.view;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return this.record(sender, method, url, null, body, missing);
    }
    const path = parsed.pathname,
      route = path + parsed.search;
    const reply = (status: number | null, value: Body) =>
      this.record(sender, method, route, status, body, value);
    if (!v.on || parsed.origin !== new URL(address).origin || parsed.username || parsed.password)
      return reply(null, missing);
    if (method === 'GET' && path === '/')
      return reply(200, { page: 'Nadzorna ploča · ' + v.recipe.exercise });
    if (method === 'GET' && path === this.statePath) {
      const age = (v.time - (v.lastSeen ?? v.time)) / 1000;
      const sampleAge = v.sampleSeen === undefined ? null : Math.max(0, v.time - v.sampleSeen);
      const t = v.tickets.at(-1);
      const pending = t
        ? {
            id: t.id,
            command: t.command,
            status:
              t.ack !== undefined
                ? t.accepted
                  ? 'PRIHVACENO'
                  : 'ODBIJENO'
                : v.time - t.issued > 4000
                  ? 'ISTEKLO BEZ POTVRDE'
                  : 'CEKA POTVRDU',
          }
        : null;
      const row = this.mp
        ? { state: this.wireState, age, sample_age_ms: sampleAge, pending }
        : {
            state: this.wireState,
            age_s: age,
            new_sample_age_s: sampleAge === null ? null : sampleAge / 1000,
            paused: false,
            queue: this.queue.length,
          };
      return reply(200, this.wireState ? { u07: row } : {});
    }
    if (method === 'POST' && path === (this.mp ? '/api/command' : '/ui/action')) {
      if (!this.mp && !authorized)
        return reply(403, { error: 'Upiši ogledni upravljački ključ s kartice uređaja.' });
      if (
        body.device !== 'u07' ||
        !v.latest ||
        v.time - v.lastSeen! > 6000 ||
        !commands.includes(body.command)
      ) {
        return reply(400, { error: 'Odabrani uređaj nema svježu vezu ili je naredba nepoznata.' });
      }
      if (!this.mp && this.queue.length >= 16) return reply(400, { error: 'Red naredbi je pun.' });
      const ticket: Ticket = {
        id: v.tickets.length + 1,
        command: body.command,
        issued: v.time,
        challenge: this.challenge,
      };
      v.tickets.push(ticket);
      if (this.mp) this.queue = [ticket];
      else this.queue.push(ticket);
      return reply(
        200,
        this.mp
          ? { queued: ticket.id }
          : { message: 'Naredba je stavljena u red.', command: this.envelope(ticket) },
      );
    }
    if (sender === 'ESP32' && method === 'GET' && !this.mp && path === '/api/command') {
      const cmd =
        parsed.searchParams.get('device') === 'u07' && parsed.searchParams.get('session') === this.session
          ? this.queue.shift()
          : undefined;
      if (cmd) cmd.delivered = v.time;
      return reply(200, cmd ? this.envelope(cmd) : {});
    }
    if (sender === 'ESP32' && method === 'POST' && path === (this.mp ? '/api/update' : '/api/state')) {
      this.wireState = body;
      v.lastSeen = v.time;
      if (!this.mp)
        return reply(200, {
          type: 'heartbeat',
          device: 'u07',
          boot_id: v.recipe.boot,
          session_token: this.session,
          challenge: this.challenge,
        });
      const t = this.queue[0];
      const send = t && v.time - t.issued <= 4000 && body.ack_id !== t.id;
      if (send) t.delivered ??= v.time;
      return reply(200, {
        device: 'u07',
        boot: v.recipe.boot,
        session: this.session,
        server: '0000000000000001',
        request: body.request,
        cmd_id: v.tickets.at(-1)?.id ?? 0,
        command: send ? t.command : null,
      });
    }
    return reply(404, { error: 'Nepoznata putanja.' });
  }
  private envelope(t: Ticket) {
    return {
      type: 'command',
      device: 'u07',
      boot_id: this.view.recipe.boot,
      session_token: this.session,
      challenge: t.challenge,
      cmd_id: t.id,
      ttl_ms: 6000,
      command: t.command,
    };
  }
  // These calls are made by the executing board program. A browser action cannot produce a report.
  readonly port = {
    boot: (i: number) => (i >= 0 && i < 4 ? parseInt(this.view.recipe.boot.slice(i * 4, i * 4 + 4), 16) : 0),
    state: (
      seq: number,
      time: number,
      milliC: number,
      manual: number,
      open: number,
      ackId: number,
      code: number,
      accepted: number,
    ) => {
      const v = this.view,
        valid = milliC !== -1000000 && Number.isFinite(milliC);
      if (!Number.isSafeInteger(seq) || seq < 1 || !Number.isSafeInteger(time) || time < 0) return -1;
      const s: Report = {
        device: 'u07',
        boot: v.recipe.boot,
        seq,
        time,
        temperature: valid ? milliC / 1000 : null,
        valid,
        manual: !!manual,
        open: !!open,
        ackId,
        action: commands[code - 1],
        accepted: !!accepted,
      };
      const base = {
        device: s.device,
        sample_seq: seq,
        sample_time_ms: time,
        valid,
        mode: s.manual ? 'MANUAL' : 'AUTO',
        target: s.open ? 'OPEN' : 'CLOSED',
        sample_age_ms: valid ? 0 : null,
        actuatorArmed: true,
      };
      const ack = {
        type: 'ack',
        device: 'u07',
        boot_id: s.boot,
        session_token: this.session,
        cmd_id: ackId,
        accepted: s.accepted,
        reason: s.accepted ? 'OK' : 'INVALID_MEASUREMENT',
        mode: base.mode,
        target: base.target,
      };
      ++this.requestNo;
      const payload = this.mp
        ? {
            ...base,
            boot: s.boot,
            session: this.session,
            request: this.requestNo,
            seq,
            unit: 'degC',
            simulated: true,
            raw_c: s.temperature,
            temp_c: s.temperature,
            status: valid ? 'VALJANO' : 'NEVALJANO',
            ack_id: ackId,
            ack_command: s.action ?? null,
            ack_result: ackId ? (s.accepted ? 'PRIHVACENO' : 'ODBIJENO_MJERENJE_ILI_VEZA') : 'NEMA_NAREDBE',
          }
        : {
            ...base,
            type: 'state',
            boot_id: s.boot,
            session_token: this.session,
            challenge: this.challenge,
            sample_value: s.temperature,
            sample_unit: 'degC',
            reading_status: valid ? 'VALID' : 'INVALID',
            last_cmd_id: ackId,
            ack: ackId ? ack : null,
          };
      const r = this.request('ESP32', 'POST', address + (this.mp ? 'api/update' : 'api/state'), payload);
      if (r.status !== 200) return -1;
      if (!valid) v.sampleSeen = undefined;
      else if (v.sampleSeen === undefined || v.latest?.seq !== s.seq) v.sampleSeen = v.time;
      v.latest = s;
      const t = v.tickets.find(
        (t) => t.id === ackId && t.delivered !== undefined && t.ack === undefined && t.command === s.action,
      );
      if (t) {
        t.ack = v.time;
        t.accepted = s.accepted;
        this.posted = t;
      }
      return this.mp && r.body.command ? r.body.cmd_id * 4 + commands.indexOf(r.body.command) + 1 : 0;
    },
    poll: () => {
      const r = this.request('ESP32', 'GET', address + 'api/command?device=u07&session=' + this.session);
      return r.status !== 200
        ? -1
        : r.body.command
          ? r.body.cmd_id * 4 + commands.indexOf(r.body.command) + 1
          : 0;
    },
  };
  at(time: number) {
    this.view.time = Math.max(this.view.time, Math.floor(time));
  }
  private refresh() {
    const v = this.view;
    v.displayed = undefined;
    if (!v.page) return;
    const r = this.request('Preglednik', 'GET', new URL(this.statePath, address).href);
    if (r.status !== 200) {
      v.message = r.body.error;
      return;
    }
    if (r.body[v.device]) v.displayed = v.latest;
  }
  act(a: Action) {
    const v = this.view;
    if (
      !validAction(a) ||
      v.recipe.actions.length >= maxActions ||
      (a.kind === 'next' && (v.stopped || v.steps >= maxSteps)) ||
      (a.kind === 'wait' && !v.stopped)
    )
      return false;
    v.recipe.actions.push(a);
    switch (a.kind) {
      case 'next':
        v.steps++;
        break;
      case 'stop':
        v.stopped = true;
        v.message = 'Pločica je zaustavljena. Poslužitelj još prima zahtjeve preglednika.';
        break;
      case 'wait':
        this.at(v.time + 2000);
        this.refresh();
        break;
      case 'open': {
        v.url = a.value.trim();
        v.displayed = undefined;
        const r = this.request('Preglednik', 'GET', v.url);
        v.page = r.status === 200 && !!r.body.page;
        v.message = v.page
          ? 'Nadzorna ploča je otvorena.'
          : (r.body.error ?? 'Odgovor usluge dostupan je u Prometu.');
        this.refresh();
        break;
      }
      case 'view': {
        const previous = v.device;
        v.device = a.value.trim();
        this.refresh();
        if (v.recipe.exercise === 'V2.3' && v.on && v.page && previous !== v.device) {
          if (v.device !== 'u07' && v.local && !v.otherDevice?.next)
            v.otherDevice = { device: v.device, previous: v.local.seq, next: 0 };
          if (
            v.device === 'u07' &&
            v.otherDevice?.next &&
            v.displayed &&
            v.displayed.seq >= v.otherDevice.next
          )
            v.otherDevice.restored = v.displayed.seq;
        }
        break;
      }
      case 'refresh':
        if (!v.page && v.url) {
          const r = this.request('Preglednik', 'GET', v.url);
          v.page = r.status === 200 && !!r.body.page;
          v.message = v.page
            ? 'Nadzorna ploča je otvorena.'
            : (r.body.error ?? 'Prikaz odgovora je u Prometu.');
        }
        this.refresh();
        if (v.recipe.exercise === 'V2.2' && v.displayed?.valid && v.local?.seq === v.displayed.seq) {
          const seq = v.displayed.seq;
          this.lastRefresh = { seq, count: this.lastRefresh.seq === seq ? this.lastRefresh.count + 1 : 1 };
          if (this.lastRefresh.count >= 2) v.repeatRefresh = { seq, time: v.displayed.time };
        }
        break;
      case 'intervals': {
        if (v.recipe.exercise !== 'V2.2') break;
        const samples = consecutiveSamples(v);
        if (!samples) {
          v.message = 'Najprije označi tri uzastopna uzorka.';
          break;
        }
        v.calculation = { seq: samples.map((s) => s.seq), first: a.first, second: a.second };
        v.message = 'Spremljen je izračun za označena tri uzorka.';
        break;
      }
      case 'inspect': {
        if (v.recipe.exercise !== 'V2.3') break;
        const row = v.traffic.find((r) => r.n === a.line);
        if (row) {
          v.inspected = row;
          v.message = 'Za Word je odabrana razmjena #' + row.n + '.';
        }
        break;
      }
      case 'service':
        v.on = a.on;
        if (!a.on) v.displayed = undefined;
        v.message = a.on ? 'Usluga je pokrenuta. Osvježi stranicu.' : 'Usluga je zaustavljena.';
        break;
      case 'command': {
        if (!v.page) break;
        const r = this.request(
          'Preglednik',
          'POST',
          new URL(this.mp ? '/api/command' : '/ui/action', address).href,
          { device: v.device, command: a.command },
          a.authorized,
        );
        v.message =
          r.status === 200
            ? 'Usluga je zaprimila ' +
              a.command +
              ' #' +
              (r.body.queued ?? r.body.command.cmd_id) +
              '. Pričekaj potvrdu uređaja.'
            : r.body.error;
        break;
      }
      case 'mark': {
        const { local, displayed } = v;
        if (
          v.page &&
          v.on &&
          local?.valid &&
          displayed?.valid &&
          displayed.device === local.device &&
          a.boot === local.boot &&
          displayed.boot === a.boot &&
          a.seq === local.seq &&
          displayed.seq === a.seq &&
          local.time === displayed.time &&
          Math.abs(local.temperature! - displayed.temperature!) < 0.011 &&
          v.sampleSeen !== undefined &&
          v.time - v.sampleSeen <= 6000
        ) {
          if (!v.marks.some((m) => m.seq === a.seq || m.conversion === local.conversion))
            v.marks.push({ ...local, observedAt: v.lastSeen });
          else {
            v.message = 'Ovaj je uzorak već označen.';
            break;
          }
          v.message = 'Uspoređen uzorak #' + a.seq + '.';
        } else v.message = 'Odaberi isti valjani uzorak u Izlazu i na stranici.';
        break;
      }
    }
    return true;
  }
  finish(stage: Stage) {
    const v = this.view,
      frame = stage.frame;
    // Match the board's local serial line with an independent sensor read and its physical outputs.
    const row = stage.lines
      .map((l) => l.text.match(/^device=(\w+) boot=([0-9a-f]{16}) seq=(\d+) t_ms=(\d+) T_C=(\S+)$/))
      .filter(Boolean)
      .at(-1);
    const sensor = Object.values(frame?.oneWireDevices ?? {})
      .flatMap((d) => (d.powered ? (d.readings ?? []).filter((r) => r.valid) : []))
      .at(-1);
    if (row) {
      const t = Number(row[5]),
        valid =
          Number.isFinite(t) &&
          !!sensor &&
          !sensor.busy &&
          sensor.sample > this.lastConversion &&
          Math.abs(sensor.temperature - t) < 0.011;
      if (sensor) this.lastConversion = Math.max(this.lastConversion, sensor.sample);
      v.local = {
        device: row[1],
        boot: row[2],
        seq: Number(row[3]),
        time: Number(row[4]),
        temperature: valid ? t : null,
        valid,
        conversion: sensor?.sample,
      };
      if (!valid || t <= 26) this.autoOpen = false;
      else if (t >= 27) this.autoOpen = true;
    }
    const current = frame?.leds.led21?.currentMa,
      servo = frame?.servos?.servo;
    v.pins = { led: (current ?? 0) > 0.35, pulse: servo?.pulseUs ?? null };
    const t = this.posted,
      s = v.latest;
    if (t && s) {
      const expected = t.command === 'AUTO' ? this.autoOpen : t.command === 'OPEN';
      t.processed =
        !!row &&
        !!v.local?.valid &&
        v.local.boot === s.boot &&
        v.local.seq === s.seq &&
        v.local.time === s.time &&
        Math.abs(v.local.temperature! - s.temperature!) < 0.011 &&
        s.manual === (t.command !== 'AUTO') &&
        s.open === expected;
      t.observedLed = v.pins.led;
      t.observedTarget = s.open ? 'OPEN' : 'CLOSED';
      t.observedPulse = v.pins.pulse;
      t.outputs =
        t.processed &&
        current != null &&
        (expected ? current > 0.35 : current < 0.05) &&
        !!servo?.powered &&
        Math.abs((servo.pulseUs ?? 0) - (expected ? 2000 : 1000)) < 28;
      this.posted = undefined;
    }
    this.refresh();
    if (
      v.recipe.exercise === 'V2.3' &&
      v.page &&
      v.on &&
      v.otherDevice &&
      !v.otherDevice.restored &&
      v.device === v.otherDevice.device &&
      !v.displayed &&
      row &&
      v.local?.valid &&
      v.local.seq > v.otherDevice.previous
    )
      v.otherDevice.next = v.local.seq;
    if (
      v.recipe.exercise === 'V2.2' &&
      row &&
      v.local?.valid &&
      v.displayed?.valid &&
      s &&
      !s.manual &&
      v.local.seq === s.seq &&
      v.local.time === s.time &&
      current != null
    ) {
      const temperature = v.local.temperature!;
      const observation = { seq: s.seq, temperature, open: s.open, led: v.pins.led };
      const thermal = (v.thermal ??= []);
      const last = thermal.at(-1);
      if (!last || temperature !== last.temperature || s.open !== last.open || v.pins.led !== last.led)
        thermal.push(observation);
    }
  }
  conditions() {
    const v = this.view;
    const verified = (c: Command) =>
      v.tickets.some((t) => t.command === c && t.accepted === true && t.outputs === true);
    const accepted = (c: Command) =>
      v.tickets.some(
        (t) => t.command === c && t.accepted === true && t.ack !== undefined && t.processed === true,
      );
    // Manual and automatic mode must also have been observed in the program and circuit.
    return [1, 2, 3]
      .map((n) => v.marks.length >= n)
      .concat(
        commands.map(accepted),
        verified('OPEN') && verified('CLOSE'),
        verified('AUTO') &&
          v.tickets.some(
            (t) =>
              t.command === 'AUTO' &&
              t.outputs &&
              v.tickets.some((old) => old.command !== 'AUTO' && old.accepted && old.outputs && old.id < t.id),
          ),
      );
  }
}

export const httpConditions = [
  'Uspoređen je prvi valjani uzorak uređaja i preglednika.',
  'Uspoređen je drugi različiti uzorak istog pokretanja.',
  'Uspoređen je treći različiti uzorak istog pokretanja.',
  ...commands.map((c) => 'Pločica je preuzela i obradila ' + c + ' te poslala odgovarajući ACK.'),
  'U oba ručna položaja izmjereni LED21 i servo odgovaraju cilju.',
  'Nakon ručnog rada AUTO postavlja cilj prema temperaturi.',
];
export const httpQuestion = 'Što dokazuje da je pločica obradila naredbu?';
export const httpAnswers = [
  'HTTP 200 pri kliku na OPEN',
  'Novi broj uzorka na stranici',
  'Uređaj vraća prihvaćeni ACK s istim brojem naredbe i odgovarajućim stanjem.',
];
export function wordExcerpt(v: HttpView) {
  const rows = [
    'Simulacija · ' +
      v.recipe.exercise +
      ' · ' +
      (v.recipe.profile === 'mp-http-1' ? 'MicroPython' : 'Arduino/C++'),
    'Uređaj u07 · pokretanje ' + v.recipe.boot,
    'Uspoređeni lokalni i mrežni uzorci',
  ];
  for (const s of v.marks)
    rows.push('#' + s.seq + ' · ' + s.time + ' ms · ' + s.temperature + ' °C · valjano');
  for (const t of v.tickets)
    rows.push(
      t.command +
        ' #' +
        t.id +
        ' · usluga ' +
        t.issued +
        ' ms · ESP32 ' +
        (t.delivered === undefined ? 'čeka' : t.delivered + ' ms') +
        ' · ACK ' +
        (t.ack === undefined
          ? 'čeka'
          : '#' + t.id + ' ' + (t.accepted ? 'prihvaćeno' : 'odbijeno') + ' u ' + t.ack + ' ms') +
        (t.observedTarget
          ? ' · cilj ' +
            t.observedTarget +
            ' · LED21 ' +
            (t.observedLed ? 'svijetli' : 'ugašena') +
            ' · servo ' +
            (t.observedPulse == null ? '—' : Math.round(t.observedPulse) + ' µs')
          : ''),
    );
  const mp = v.recipe.profile === 'mp-http-1';
  for (const t of v.tickets) {
    const sent = v.traffic.find(
      (r) =>
        r.sender === 'Preglednik' &&
        r.method === 'POST' &&
        (mp ? r.response.queued : r.response.command?.cmd_id) === t.id,
    );
    const delivery = v.traffic.find(
      (r) => r.sender === 'ESP32' && r.response.cmd_id === t.id && r.response.command === t.command,
    );
    const ack = v.traffic.find(
      (r) =>
        r.sender === 'ESP32' &&
        r.method === 'POST' &&
        r.status === 200 &&
        (mp ? r.request.ack_id : r.request.ack?.cmd_id) === t.id,
    );
    if (sent)
      rows.push(
        sent.method +
          ' ' +
          tracePath(sent.path) +
          ' → HTTP ' +
          sent.status +
          ' · ' +
          (mp ? 'queued' : 'cmd_id') +
          ' = ' +
          t.id,
      );
    if (delivery)
      rows.push(
        delivery.method +
          ' ' +
          tracePath(delivery.path).split('?')[0] +
          ' → HTTP ' +
          delivery.status +
          ' · ' +
          t.command +
          ' #' +
          t.id,
      );
    if (ack)
      rows.push(
        ack.method +
          ' ' +
          tracePath(ack.path) +
          ' → HTTP ' +
          ack.status +
          ' · ' +
          (mp
            ? 'ack_id = ' + t.id + ' · ' + ack.request.ack_result
            : 'ack.cmd_id = ' + t.id + ' · accepted = ' + ack.request.ack.accepted),
      );
  }
  if (v.recipe.exercise === 'V2.2') {
    if (v.calculation)
      rows.push(
        `Moj izračun za #${v.calculation.seq.join(', #')} · Δ1 = ${v.calculation.first} ms · Δ2 = ${v.calculation.second} ms`,
      );
    if (v.repeatRefresh)
      rows.push(
        `Dva osvježavanja · uzorak #${v.repeatRefresh.seq} · vrijeme uređaja ${v.repeatRefresh.time} ms`,
      );
    for (const s of v.thermal ?? [])
      rows.push(
        `AUTO #${s.seq} · ${s.temperature} °C · cilj ${s.open ? 'OPEN' : 'CLOSED'} · LED21 ${s.led ? 'svijetli' : 'ugašena'}`,
      );
  }
  if (v.recipe.exercise === 'V2.3') {
    const r = v.inspected;
    if (r)
      rows.push(
        `Odabrana HTTP razmjena #${r.n} · ${r.sender} · ${r.method} ${tracePath(r.path)} · ${r.status === null ? 'usluga nedostupna' : 'HTTP ' + r.status}`,
        'Zahtjev ' + JSON.stringify(publicFields(r.request)),
        'Odgovor ' + JSON.stringify(publicFields(r.response)),
      );
    const other = v.otherDevice;
    if (other?.next)
      rows.push(
        `Promatrana oznaka „${other.device}” bez podataka · lokalni u07 #${other.previous} → #${other.next} · povratak na u07 ${other.restored ? '#' + other.restored : 'nije zabilježen'}`,
      );
  }
  return rows.join('\n');
}

export function consecutiveSamples(v: HttpView) {
  for (let n = v.marks.length; n >= 3; n--) {
    const triple = v.marks.slice(n - 3, n);
    if (triple.every((s, i) => s.seq === triple[0].seq + i)) return triple;
  }
}
export function consecutiveCount(v: HttpView) {
  if (consecutiveSamples(v)) return 3;
  const last = v.marks.at(-1),
    previous = v.marks.at(-2);
  if (!last) return 0;
  return previous && previous.seq + 1 === last.seq ? 2 : 1;
}
export function timingConditions(v: HttpView, slot: number) {
  const c = v.calculation,
    samples = c?.seq.map((seq) => v.marks.find((s) => s.seq === seq));
  const expected = slot === 1 ? 3000 : 2000;
  function gap(i: number, answer?: number) {
    const a = samples?.[i],
      b = samples?.[i + 1];
    if (!a || !b || a.observedAt === undefined || b.observedAt === undefined) return false;
    const measured = b.time - a.time;
    return (
      measured === answer &&
      Math.abs(measured - expected) <= 80 &&
      Math.abs(b.observedAt - a.observedAt - measured) <= 80
    );
  }
  const pattern = [
    [26.5, false],
    [27, true],
    [26.5, true],
    [26, false],
  ] as const;
  const rows = v.thermal ?? [];
  const hysteresis = rows.some((_, start) =>
    pattern.every(([temp, open], i) => {
      const r = rows[start + i];
      return r && r.temperature === temp && r.open === open && r.led === open;
    }),
  );
  const triple = consecutiveSamples(v);
  const observedPeriod =
    !!triple &&
    triple.slice(1).every((b, i) => {
      const a = triple[i];
      return (
        a.observedAt !== undefined &&
        b.observedAt !== undefined &&
        Math.abs(b.time - a.time - expected) <= 80 &&
        Math.abs(b.observedAt - a.observedAt - expected) <= 80
      );
    });
  return [!!triple, gap(0, c?.first), gap(1, c?.second), !!v.repeatRefresh, hysteresis, observedPeriod];
}
export function comparisonConditions(v: HttpView) {
  const mp = v.recipe.profile === 'mp-http-1',
    r = v.inspected;
  const completed = (t: Ticket) => t.accepted && t.processed && t.outputs && t.ack !== undefined;
  const opens = v.tickets.filter((t) => t.command === 'OPEN');
  const relevant =
    r?.sender === 'ESP32' &&
    r.method === 'POST' &&
    r.status === 200 &&
    opens.some((t) =>
      mp
        ? r.path === '/api/update' && r.response.cmd_id === t.id && r.response.command === 'OPEN'
        : r.path === '/api/state' && r.request.ack?.cmd_id === t.id && r.request.ack?.accepted === true,
    );
  const ack = opens.some((t) => completed(t) && (mp ? r?.response.cmd_id : r?.request.ack?.cmd_id) === t.id);
  const auto = v.tickets.some(
    (t) => t.command === 'AUTO' && completed(t) && opens.some((o) => completed(o) && o.id < t.id),
  );
  return [v.marks.length > 0, !!relevant, !!relevant && ack, auto, !!v.otherDevice?.restored];
}
