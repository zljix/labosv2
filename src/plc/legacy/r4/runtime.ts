import { electrical, emptyControls, type Bits, type Controls, type Electrical, type Wire } from './panel';
import { emptyImage, evaluate, type Image, type Instruction } from './program';

export const scanMs = 100;
export interface Scan {
  index: number;
  time: number;
  panel: Electrical;
  sampled: Bits;
  image: Image;
  trip: string;
}
export function initialScan(): Scan {
  const panel = electrical([], emptyControls(), {});
  return { index: 0, time: 0, panel, sampled: panel.inputs, image: emptyImage(), trip: '' };
}
export function step(old: Scan, code: Instruction[], wires: Wire[], controls: Controls): Scan {
  const time = old.time + scanMs;
  const before = electrical(wires, controls, old.image.bits, old.panel, controls.power ? old.trip : '');
  const signals = {
    ...before.inputs,
    ...Object.fromEntries(['F1', 'F2', 'F3', 'F4'].map((k) => [k, !!controls[k as keyof Controls]])),
  };
  const image = evaluate(code, signals, old.image, time);
  const panel = electrical(wires, controls, image.bits, before, before.fault);
  return { index: old.index + 1, time, panel, sampled: before.inputs, image, trip: panel.fault };
}
export interface Event {
  controls: Controls;
  cycles: number;
}
export interface Trace {
  cycle: number;
  ms: number;
  inputs: Bits;
  outputs: Bits;
  loads: Bits;
  count: number;
  messages: string[];
  fault: string;
}
export function traceRow(s: Scan): Trace {
  return {
    cycle: s.index,
    ms: s.time,
    inputs: s.sampled,
    outputs: { ...s.image.bits },
    loads: s.panel.loads,
    count: s.image.count,
    messages: s.image.messages,
    fault: s.trip,
  };
}
export function replay(code: Instruction[], wires: Wire[], events: Event[]) {
  let scan = initialScan();
  const trace: Trace[] = [];
  for (const e of events)
    for (let n = 0; n < e.cycles; n++) {
      scan = step(scan, code, wires, e.controls);
      trace.push(traceRow(scan));
    }
  return { scan, trace };
}
