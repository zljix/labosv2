import type { Frame } from './scenarios';

export interface LightEvent {
  on: boolean;
  inputMs: number;
  outputMs?: number;
  already: boolean;
}

// Reference demand is the nominal threshold before hysteresis. This lets a pupil
// see both the pulses suppressed by filtering and the delay of an accepted pulse.
export function lightTiming(frames: Frame[]) {
  const events: LightEvent[] = [];
  let previousDemand = false,
    previousRelay = false,
    previousTime = -Infinity,
    switches = 0;
  let pending: LightEvent | undefined;
  for (const { input, output } of frames) {
    const time = input.vrijeme,
      relay = output.relej;
    if (
      typeof time !== 'number' ||
      !Number.isFinite(time) ||
      time < 0 ||
      time < previousTime ||
      typeof relay !== 'boolean' ||
      typeof input.lux !== 'number' ||
      !Number.isFinite(input.lux) ||
      typeof input.prag !== 'number' ||
      !Number.isFinite(input.prag) ||
      typeof input.prisutan !== 'boolean' ||
      !['UKLJ', 'ISKLJ', 'AUTO'].includes(String(input.nacin))
    )
      return undefined;
    const demand =
      input.nacin === 'UKLJ' || (input.nacin === 'AUTO' && input.prisutan && input.lux < input.prag);
    if (demand !== previousDemand) {
      const event: LightEvent = {
        on: demand,
        inputMs: time,
        already: previousRelay === demand && relay === demand,
      };
      events.push(event);
      pending = event.already ? undefined : event;
    }
    if (relay !== previousRelay) switches++;
    if (pending && relay === pending.on) {
      pending.outputMs = time;
      pending = undefined;
    }
    previousTime = time;
    previousRelay = relay;
    previousDemand = demand;
  }
  return { events, switches };
}

export function lightResponse(event: LightEvent) {
  if (event.already) return 'Relej je već u traženom stanju';
  return event.outputMs === undefined
    ? 'Bez odziva u promatranom intervalu'
    : event.outputMs - event.inputMs + ' ms';
}
export function sameLightStimuli(a: Frame[], b: Frame[]) {
  return (
    a.length > 0 &&
    a.length === b.length &&
    a.every(({ input }, i) =>
      ['vrijeme', 'lux', 'prisutan', 'nacin', 'prag', 'prostor'].every((k) => input[k] === b[i].input[k]),
    )
  );
}
