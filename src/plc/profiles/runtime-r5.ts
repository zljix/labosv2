// Isolated R5 teaching runtime. R4 replay remains byte-for-byte unchanged.
import { emptyImage, evaluate, type Image, type Instruction } from '../legacy/r4/program';
import type { Bits, Wire } from '../legacy/r4/panel';
import { initialR5Controls, R5_SCAN_MS, solveR5Circuit, type R5Controls, type R5Circuit } from './r5';

export interface R5Event {
  controls: R5Controls;
  cycles: number;
  resetProtection?: boolean;
}
export interface R5Scan {
  index: number;
  time: number;
  sampled: Bits;
  analogSample: { AI0: number; AI1: number };
  image: Image;
  circuit: R5Circuit;
}
export function initialR5Scan(): R5Scan {
  const circuit = solveR5Circuit([], initialR5Controls(), {});
  return { index: 0, time: 0, sampled: circuit.electrical.inputs, analogSample: circuit.analog,
    image: emptyImage(), circuit };
}
export function stepR5(old: R5Scan, code: Instruction[], wires: Wire[], controls: R5Controls,
  resetProtection = false): R5Scan {
  const time = old.time + R5_SCAN_MS;
  const before = solveR5Circuit(wires, controls, old.image.bits, old.circuit, resetProtection);
  const signals = {
    ...before.electrical.inputs,
    // Abstract local HMI commands. These aliases are NOT physical PLC terminals.
    F1: controls.main && !!controls.hmiAck,
    F2: controls.main && !!controls.hmiReset,
  };
  // S0 switches the working branch, not the CPU supply. Main OFF resets this
  // teaching runtime's non-retentive memory; no claim about actual CPU retentivity.
  const image = controls.main ? evaluate(code, signals, old.image, time) : emptyImage();
  const circuit = solveR5Circuit(wires, controls, image.bits, before);
  return { index: old.index + 1, time, sampled: before.electrical.inputs,
    analogSample: before.analog, image, circuit };
}
export function traceR5(s: R5Scan) {
  return { cycle: s.index, ms: s.time, inputs: { ...s.sampled }, analog: { ...s.analogSample },
    outputs: { ...s.image.bits }, loads: { ...s.circuit.electrical.loads },
    count: s.image.count, messages: [...s.image.messages],
    branchPowered: s.circuit.branchPowered, protectionTripped: s.circuit.protectionTripped,
    fault: s.circuit.electrical.fault };
}
export function replayR5(code: Instruction[], wires: Wire[], events: R5Event[]) {
  let scan = initialR5Scan();
  const trace: ReturnType<typeof traceR5>[] = [];
  for (const event of events)
    for (let i = 0; i < event.cycles; i++) {
      scan = stepR5(scan, code, wires, event.controls, i === 0 && !!event.resetProtection);
      trace.push(traceR5(scan));
    }
  return { scan, trace };
}
