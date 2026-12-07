import { compile, type Instruction } from '../legacy/r4/program';
import { scenarios as legacyScenarios, type Point } from '../legacy/r4/check';
import { diagnostics } from '../legacy/r4/course';
import { outputs, lamps, type Wire } from '../legacy/r4/panel';
import { r5ReferenceWires } from './packing-r5';
import { initialR5Controls, digitalControls, solveR5Circuit, type R5Controls } from './r5';
import { initialR5Scan, stepR5 } from './runtime-r5';
import { parseR5Project, type R5ExerciseId, type R5Project } from '../adapters/versioned-project';

interface Step {set: Partial<R5Controls>; expect: Record<string,boolean|number>; cycles: number}
interface Scenario {name:string; steps:Step[]}
const at = (set:Partial<R5Controls>,expect:Step['expect']={},cycles=1): Step => ({set,expect,cycles});
const scenario = (name:string,...steps:Step[]): Scenario => ({name,steps});
const startBox = [at({SW1:true,LS:true}, {},21),at({START:true},{Q1:true}),at({START:false})];
const onePart = [at({B1:true},{count:1,Q1:true},4),at({B1:false})];
export function r5Scenarios(id:R5ExerciseId):Scenario[] {
  if (id === 'PLC02') return [
    scenario('START uključuje',at({}, {Q1:false}),at({START:true},{Q1:true})),
    scenario('Samodržanje nakon otpuštanja',at({}),at({START:true}),at({START:false},{Q1:true},4)),
    scenario('STOP prekida rad',at({}),at({START:true}),at({START:false},{Q1:true}),at({STOP:true},{Q1:false})),
    scenario('STOP ima prednost; zadržan START ne pokreće ponovno',at({}),at({START:true},{Q1:true}),
      at({STOP:true},{Q1:false}),at({STOP:false},{Q1:false})),
    scenario('Otpuštanje i novi START',at({}),at({START:true}),at({STOP:true},{Q1:false}),
      at({STOP:false},{Q1:false}),at({START:false},{Q1:false}),at({START:true},{Q1:true})),
  ];
  if (id === 'PLC10') return [
    scenario('Kutija mora biti prisutna 2 s i traži novi START',at({LS:true,SW1:true}),
      at({START:true},{Q1:false},21),at({START:false}),at({START:true},{Q1:true})),
    scenario('Treći novi predmet završava seriju u istom ciklusu',...startBox,...onePart,
      at({B1:true},{count:2,Q1:true}),at({B1:false}),at({B1:true},{count:3,Q1:false,Q2:true})),
    scenario('STOP čuva broj; zadržani B1 nije novi predmet',...startBox,...onePart,
      at({B1:true},{count:2,Q1:true}),at({STOP:true},{Q1:false,Q3:false,count:2}),
      at({STOP:false},{Q1:false,Q3:false,count:2}),at({START:true},{Q1:true,count:2}),
      at({START:false,B1:false}),at({B1:true},{count:3,Q1:false,Q2:true})),
    scenario('Gubitak kutije, ACK, RESET i novi START',...startBox,...onePart,
      at({LS:false},{Q1:false,Q3:true,Q4:true,count:1}),
      at({LS:true},{Q1:false,Q3:true,count:1},21),
      at({hmiAck:true},{Q3:true,Q4:false,count:1}),
      at({hmiAck:false,hmiReset:true},{Q1:false,Q3:false,Q4:false,count:0}),
      at({hmiReset:false},{Q1:false}),at({START:true},{Q1:true})),
    scenario('Ručni JOG: jedan pomak po novom pritisku',...startBox,
      at({SW1:false},{Q1:false}),at({S1:true},{Q1:true}),at({},{Q1:false},2),
      at({S1:false}),at({S1:true},{Q1:true,count:0})),
  ];
  // Same original exercises and thresholds; translate only the power controls.
  return legacyScenarios(id).map(s => ({name:s.name,steps:s.steps.map(step => {
    const {power,F1,F2,F3,F4,...digital}=step.set;
    return {set:{...digital,...(power!==undefined && {main:power,s0:power})},
      expect:step.expect as Step['expect'],cycles:step.cycles};
  })}));
}
export function runR5Scenario(code:Instruction[],wires:Wire[],s:Scenario,checkLoads=false):Point {
  let scan=initialR5Scan();
  let controls={...initialR5Controls(),main:true,s0:true};
  for (const step of s.steps) {
    controls={...controls,...step.set};
    for (let i=0;i<step.cycles;i++) scan=stepR5(scan,code,wires,controls);
    const expected={...step.expect};
    if (checkLoads) {
      for (const [i,q] of outputs.entries()) if (q in expected) expected[lamps[i]]=expected[q];
      if (scan.circuit.protectionTripped || scan.circuit.electrical.fault)
        return {label:s.name,passed:false,detail:'Kvar radne grane u ciklusu '+scan.index};
    }
    for (const [tag,want] of Object.entries(expected)) {
      const observed=tag==='count'?scan.image.count:!!(scan.image.bits[tag]??scan.sampled[tag]??scan.circuit.electrical.loads[tag]);
      if (observed!==want)
        return {label:s.name,passed:false,detail:'Ciklus '+scan.index+' ('+scan.time+' ms), '+tag+
          ' · očekivano '+Number(want)+', opaženo '+Number(observed)+'.'};
    }
  }
  return {label:s.name,passed:true,detail:'Očekivano stanje u svim zadanim koracima.'};
}
const wiringGroups:Record<R5ExerciseId,string[][]>={
  PLC01:[['I1'],['H1+'],['H1-']],
  PLC02:[['I1'],['I2'],['H1']],
  PLC03:[['I1'],['I2'],['H1','H2','H3']],
  PLC04:[['I1'],['H2'],['H1']],
  PLC05:[['I1'],['I2'],['H1']],
  PLC10:[['I1','I2','I4'],['I8','I5','I6'],['H1','H2','H3','BZ']],
};
function checkWiring(id:R5ExerciseId,wires:Wire[]):Point[]{
  const groups=wiringGroups[id], reference=r5ReferenceWires(id);
  const points=groups.map(tags=>({label:'Spoj · '+tags.join(', '),passed:true,detail:'Odziv odgovara referentnom spoju.'}));
  const on={...initialR5Controls(),main:true,s0:true};
  const probes=[{...on,s0:false},on,...digitalControls.map(d=>({...on,[d]:true}))];
  for (const controls of probes) for (const mask of [0,1,2,4,8,15]) {
    const q=Object.fromEntries(outputs.map((tag,i)=>[tag,!!(mask&(1<<i))]));
    const read=(w:Wire[])=>{
      const c=solveR5Circuit(w,controls,q),p=c.electrical;
      return {bits:{...p.inputs,...p.loads,...p.live,...p.returns},fault:c.protectionTripped||!!p.fault};
    };
    const want=read(reference),actual=read(wires);
    groups.forEach((tags,i)=>{
      const bad=tags.find(tag=>want.bits[tag]!==actual.bits[tag]);
      if (points[i].passed&&(actual.fault||bad)){
        points[i].passed=false;
        points[i].detail=actual.fault?'Radna grana javlja kvar.':bad+' · očekivano '+Number(want.bits[bad!])+', opaženo '+Number(actual.bits[bad!])+'.';
      }
    });
  }
  return points;
}
// This is a separate rubric. Never invoke it for a R4 submission.
export function gradeR5(raw:R5Project){
  const p=parseR5Project(raw), reference=r5ReferenceWires(p.exercise), checks=r5Scenarios(p.exercise);
  const points=checkWiring(p.exercise,p.wires);
  let combined:Point[];
  try{
    const code=compile(p.program,p.language);
    points.push(...checks.map(s=>runR5Scenario(code,reference,s)));
    combined=checks.map(s=>runR5Scenario(code,p.wires,s,true));
  }catch(e){
    points.push(...checks.map(s=>({label:s.name,passed:false,detail:(e as Error).message})));
    combined=[];
  }
  const d=diagnostics[p.exercise];
  points.push(
    {label:'Predviđanje stanja '+d.output+' i '+d.load,passed:p.prediction.output===d.expected[0]&&p.prediction.lamp===d.expected[1],
      detail:'Usporedi naredbu izlazu s opaženim odzivom trošila.'},
    {label:'Prepoznavanje prekinutog priključka',passed:p.prediction.terminal===d.terminal,
      detail:'Prati vod od izvora do trošila i provjeri oba kraja.'});
  return {points,score:points.filter(p=>p.passed).length,combined};
}
