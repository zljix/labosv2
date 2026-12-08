// PLC10 R5: separate ordinary STOP and loss-of-box alarm.
// Abstract F1/F2 instructions are fed by the local KTP700 ACK/RESET commands.
import { referenceWires } from '../legacy/r4/exercises';
import { contact, newRung, type Action, type Rung, type Program } from '../legacy/r4/program';
import { graphFor, basicR5Program, basicR5Wires } from './basic-r5-exercises';
import type { R5ExerciseId } from '../adapters/versioned-project';
import type { Wire } from '../legacy/r4/panel';

function rung(id: string, expr: string, target: string, action: Action = 'OUT',
    preset = 3000, reset = 'F2', message = ''): Rung {
  const term = (s: string) => contact(s.replace(/^!/, ''), s.startsWith('!'));
  return {...newRung(id), groups: expr.split(' ').map(g => g.split('|').map(term)),
    target, action, preset, reset: term(reset), message};
}
export function packingR5Program(): Program {
  const lad = [
    rung('r1','I5','M1','TON',2000), // box continuously present
    rung('r2','I1','M2','EDGE'), // raw START edge
    rung('r3','I6','M3','EDGE'), // raw JOG edge
    rung('r4','I8','M9','EDGE'), // raw B1 edge, even if the drive is stopped
    rung('r5','M4 !I5','M6'), // loss of box in the previous running state
    rung('r6','!F2 M6|M7','M7'), // latched alarm
    rung('r7','!F2 !F1 M6|M11','M11'), // buzzer latch, ACK silences only sound
    rung('r8','I4 I2 I5 M1 !M5 !M7 !F2 M2|M4','M12'), // permitted auto cycle
    rung('r9','M12 M9','M5','CTU',3,'F2'),
    rung('r10','M12 !M5','M4'), // stop on the very cycle CV reaches 3
    rung('r11','!I4 I2 M3 !M7 !F2','M10'), // one JOG scan; inhibited by alarm/reset
    rung('r12','I2 M4|M10','Q1'),
    rung('r13','M5','Q2'),
    rung('r14','M7','Q3'),
    rung('r15','M11','Q4'),
    rung('r16','M4','M1','MSG',0,'I1','Transport · {N}'),
    rung('r17','M5','M1','MSG',0,'I1','Serija završena · {N}'),
    rung('r18','M7','M1','MSG',0,'I1','Prekid · {N}'),
    rung('r19','!M4 !M5 !M7','M1','MSG',0,'I1','Spremno · {N}'),
  ];
  return {lad,fbd:graphFor(lad)};
}
export function r5ReferenceProgram(id: R5ExerciseId): Program {
  return id === 'PLC10' ? packingR5Program() : basicR5Program(id);
}
export function r5ReferenceWires(id: R5ExerciseId): Wire[] {
  return id === 'PLC10'
    ? referenceWires(id).map(w => w[0] === 'B1-S' ? ['B1-S','I8'] : w)
    : basicR5Wires(id);
}
