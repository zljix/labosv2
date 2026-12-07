// Reference programs for the first five R5 teaching exercises.
// PLC10 is deliberately excluded until its separate process contract is implemented.
import { referenceProgram, referenceWires } from '../legacy/r4/exercises';
import { compile, contact, newRung, newBlock, ports, type Block, type Program, type Rung } from '../legacy/r4/program';
import type { R5ExerciseId } from '../adapters/versioned-project';

export type BasicR5ExerciseId = Exclude<R5ExerciseId, 'PLC10'>;
export function graphFor(lad: Rung[]): Block[] {
  const code = compile({ lad, fbd: [] }, 'LAD'), blocks: Block[] = [];
  const ids = new Map<string,string>(), depths = new Map<string,number>(), rows = new Map<number,number>();
  function emit(kind: Block['kind'], inputs: string[], tag: string, preset: number, message: string): string {
    const depth = inputs.length ? Math.max(...inputs.map(id => depths.get(id)!)) + 1 : 0;
    const row = rows.get(depth) ?? 0, id = 'n' + (blocks.length + 1);
    rows.set(depth,row+1); depths.set(id,depth);
    blocks.push({...newBlock(id,kind,20+depth*145,18+row*81),tag,preset,message,inputs});
    return id;
  }
  for (const op of code) {
    const inputs = op.inputs.map(id => ids.get(id)!);
    while (inputs.length > ports[op.kind].length) {
      const pair = inputs.splice(0,2);
      inputs.unshift(emit(op.kind,pair,'',0,''));
    }
    ids.set(op.id,emit(op.kind,inputs,op.tag,op.preset,op.message));
  }
  return blocks;
}
export function basicR5Program(id: BasicR5ExerciseId): Program {
  if (id !== 'PLC02') return referenceProgram(id);
  // R5 E-06: STOP_OK AND ((START AND READY) OR previous Q1).
  // READY is read before being updated by the second network, requiring release.
  const lad: Rung[] = [
    {...newRung('r1'), groups: [[contact('I2')],[contact('I1'),contact('Q1')],[contact('M1'),contact('Q1')]], target:'Q1'},
    {...newRung('r2'), groups: [[contact('I2')],[contact('I1',true)]], target:'M1'},
  ];
  return {lad, fbd:graphFor(lad)};
}
export function basicR5Wires(id: BasicR5ExerciseId) { return referenceWires(id); }
