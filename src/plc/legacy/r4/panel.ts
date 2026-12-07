import jacks from './panel-r4.json';

export { jacks };
export type Wire = [string, string];
export const jackByTag = new Map(jacks.map((jack) => [jack.tag, jack]));
export const devices = ['START', 'STOP', 'S1', 'S2', 'SW1', 'SW2', 'LS', 'B1', 'F1', 'F2', 'F3', 'F4'] as const;
export type Device = (typeof devices)[number];
export type Controls = Partial<Record<Device, boolean>> & { power: boolean };
export const emptyControls = (): Controls => ({ power: false });
export const inputs = Array.from({ length: 8 }, (_, i) => 'I' + (i + 1));
export const outputs = ['Q1', 'Q2', 'Q3', 'Q4'];
export const markers = Array.from({ length: 16 }, (_, i) => 'M' + (i + 1));
export const contacts = [...inputs, ...outputs, ...markers, 'F1', 'F2', 'F3', 'F4'];
export const destinations = [...outputs, ...markers];
export const lamps = ['H1', 'H2', 'H3', 'BZ'] as const;
export type Bits = Record<string, boolean>;
export interface Electrical {
  inputs: Bits;
  loads: Bits;
  live: Bits;
  returns: Bits;
  relays: [boolean, boolean];
  sensor: boolean;
  fault: string;
}

export function wireKey([a, b]: Wire) {
  return [a, b].sort().join('|');
}
export function validateWires(wires: unknown): Wire[] {
  if (!Array.isArray(wires) || wires.length > 150) throw Error('Previše spojnih vodova.');
  const seen = new Set<string>();
  return wires.map((wire) => {
    if (
      !Array.isArray(wire) ||
      wire.length !== 2 ||
      !wire.every((tag) => jackByTag.has(tag)) ||
      wire[0] === wire[1]
    )
      throw Error('Vod mora povezivati dvije različite priključnice panela R4.');
    const pair: Wire = [wire[0], wire[1]];
    if (seen.has(wireKey(pair))) throw Error('Taj vod već postoji.');
    seen.add(wireKey(pair));
    return pair;
  });
}

class Nets {
  private parent = new Map<string, string>();
  root(tag: string): string {
    const next = this.parent.get(tag);
    if (next === undefined || next === tag) return tag;
    const root = this.root(next);
    this.parent.set(tag, root);
    return root;
  }
  join(a: string, b: string) {
    this.parent.set(this.root(a), this.root(b));
  }
  joined(a: string, b: string) {
    return this.root(a) === this.root(b);
  }
}

function passiveNets(wires: Wire[], controls: Controls, coils: Bits, relays: boolean[], sensor: boolean) {
  const nets = new Nets();
  for (let i = 2; i <= 16; i++) nets.join('L1', 'L' + i);
  for (let i = 2; i <= 8; i++) nets.join('M1', 'M' + i);
  for (const [a, b] of wires) nets.join(a, b);
  for (const id of ['START', 'STOP', 'S1', 'S2', 'SW1', 'SW2'] as const)
    if (id === 'STOP' ? !controls.STOP : controls[id]) nets.join(id + '-A', id + '-B');
  nets.join('LS-C', controls.LS ? 'LS-NO' : 'LS-NC');
  for (const id of outputs) if (coils[id]) nets.join(id + '.1', id + '.2');
  relays.forEach((on, i) => nets.join('R' + (i + 1) + '-11', 'R' + (i + 1) + (on ? '-14' : '-12')));
  if (sensor) nets.join('B1+', 'B1-S');
  return nets;
}

export function electrical(
  wires: Wire[],
  controls: Controls,
  coils: Bits,
  previous?: Electrical,
  trip = '',
): Electrical {
  const off = (fault = ''): Electrical => ({
    inputs: Object.fromEntries(inputs.map((tag) => [tag, false])),
    loads: Object.fromEntries(lamps.map((tag) => [tag, false])),
    live: {},
    returns: {},
    relays: [false, false],
    sensor: false,
    fault,
  });
  if (!controls.power) return off();
  if (trip) return off(trip);
  let relays: [boolean, boolean] = previous?.relays ?? [false, false];
  let sensor = previous?.sensor ?? false;
  const visited = new Set<string>();
  for (;;) {
    const key = String(relays) + ',' + sensor;
    if (visited.has(key)) return off('Nestabilan relejni spoj. Isključi S0 i pregledaj povratne kontakte.');
    visited.add(key);
    const nets = passiveNets(wires, controls, coils, relays, sensor);
    if (nets.joined('L1', 'M1')) return off('Kratki spoj +24L i M. Isključi S0 i ispravi spoj.');
    const supplied = (plus: string, minus: string) => nets.joined(plus, 'L1') && nets.joined(minus, 'M1');
    const next: [boolean, boolean] = [supplied('R1-A1', 'R1-A2'), supplied('R2-A1', 'R2-A2')];
    const nextSensor = !!controls.B1 && supplied('B1+', 'B1-');
    if (next[0] === relays[0] && next[1] === relays[1] && nextSensor === sensor) {
      return {
        inputs: Object.fromEntries(inputs.map((tag) => [tag, nets.joined(tag, 'L1')])),
        loads: Object.fromEntries(lamps.map((tag) => [tag, supplied(tag + '+', tag + '-')])),
        live: Object.fromEntries(lamps.map((tag) => [tag + '+', nets.joined(tag + '+', 'L1')])),
        returns: Object.fromEntries(lamps.map((tag) => [tag + '-', nets.joined(tag + '-', 'M1')])),
        relays,
        sensor,
        fault: '',
      };
    }
    relays = next;
    sensor = nextSensor;
  }
}
