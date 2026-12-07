// PLC-700 R5 reference: plcsimulator 0.55, commit 33542e06db03c3dd8a90daf7209edf42e89761ea.
// This is an isolated profile, not yet an active Labos project or grading model.
import jacks from '../panel-r5.json';
import { electrical, type Electrical, type Bits, type Wire } from '../legacy/r4/panel';

export { jacks as r5Jacks };
export const R5_MODEL = 'PLC-700-R5' as const;
export const R5_SCAN_MS = 100;
export const R5_CPU = '6ES7214-1BG40-0XB0' as const;
export const R5_HMI = 'KTP700 Basic PN' as const;
export const r5Addresses: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['I' + (i + 1), '%I0.' + i])),
  ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => ['Q' + (i + 1), '%Q0.' + i])),
  AI0: '%IW64',
  AI1: '%IW66',
});
export const r5JackByTag = new Map(jacks.map(j => [j.tag, j]));
export const digitalControls = ['START', 'STOP', 'S1', 'S2', 'SW1', 'SW2', 'LS', 'B1'] as const;
export type R5Controls = Partial<Record<(typeof digitalControls)[number], boolean>> & {
  main: boolean;
  s0: boolean;
  p1: number;
  p2: number;
  // HMI commands are not physical PLC inputs. No F3/TDE alias.
  hmiAck?: boolean;
  hmiReset?: boolean;
};
export const initialR5Controls = (): R5Controls => ({ main: false, s0: false, p1: 0, p2: 0 });
export function branchOn(controls: R5Controls, tripped: boolean) {
  return controls.main && controls.s0 && !tripped;
}
export function rawAnalog(volts: number, powered: boolean) {
  if (!Number.isFinite(volts) || volts < 0 || volts > 10) throw Error('Napon mora biti od 0 do 10 V.');
  return powered ? Math.round(volts * 27648 / 10) : 0;
}
export function validateR5Wires(value: unknown): Wire[] {
  if (!Array.isArray(value) || value.length > 150) throw Error('Previše spojnih vodova.');
  const seen = new Set<string>();
  return value.map(w => {
    if (!Array.isArray(w) || w.length !== 2 ||
      !w.every(tag => typeof tag === 'string' && r5JackByTag.has(tag)) || w[0] === w[1])
      throw Error('Vod mora povezivati dvije različite priključnice panela R5.');
    const wire: Wire = [w[0], w[1]];
    const key = [...wire].sort().join('|');
    if (seen.has(key)) throw Error('Taj vod već postoji.');
    seen.add(key);
    return wire;
  });
}
export interface R5Circuit {
  electrical: Electrical;
  protectionTripped: boolean;
  branchPowered: boolean;
  analog: { AI0: number; AI1: number };
}
// Reuse the proven dry-contact net solver. R5 protection is explicitly latched;
// changing S0 alone does not reset a tripped protective device.
export function solveR5Circuit(wires: Wire[], controls: R5Controls, commands: Bits,
  previous?: R5Circuit, resetProtection = false): R5Circuit {
  const validated = validateR5Wires(wires);
  let tripped = previous?.protectionTripped ?? false;
  if (resetProtection && !controls.s0) tripped = false;
  const powered = branchOn(controls, tripped);
  const digital = Object.fromEntries(digitalControls.map(key => [key, !!controls[key]]));
  const result = electrical(validated, { ...digital, power: powered }, commands, previous?.electrical,
    tripped ? 'Zaštita F3 isključila je radnu granu. Isključi S0 i poništi zaštitu.' : '');
  if (powered && result.fault.startsWith('Kratki spoj')) tripped = true;
  if (tripped && !result.fault) result.fault = 'Zaštita F3 isključila je radnu granu. Isključi S0 i poništi zaštitu.';
  const active = branchOn(controls, tripped) && !result.fault;
  return { electrical: result, protectionTripped: tripped, branchPowered: active,
    analog: { AI0: rawAnalog(controls.p1, active), AI1: rawAnalog(controls.p2, active) } };
}
