import { expectedTemperature, modelEvidence } from '../dvosati/firstLesson';
import {partialLab, rubricVersion} from './ursRubrics';
import {hardwareConditions} from './ursMeasurements';
import {sensorConditions} from './ursSensors';
import {sensorLab} from './sensorLabs';
import {comparisonConditions,timingConditions} from '../network/httpLab';
import {stationConditions} from '../network/stationCourse';
import {replayStation} from '../network/httpExperiment';
import {mqttConditions} from '../network/mqttCourse';
import {replayMqtt,replayHttp} from '../network/httpExperiment';
import { measureLed } from './ledRubric';
import { step } from './replay';
import { practiceScenario } from './practiceReplay';
import { labScenario } from './labReplay';
import { replay, type MPResources } from './replay';
import { success, type Trial, type CheckResult } from './collections';
import type { LabId } from '../lessons/ursLab';
import type { ExerciseId } from '../lessons/collectionPlans';

export async function runTrial(
  trial: Trial,
  artifact: any,
  seed: number,
  resources?: MPResources
): Promise<CheckResult> {
  const [track, id] = trial.key.split('/'),
    lab = track === 'urs-lv';
  if(trial.yearProbe){
    if(trial.yearProbe==='correction'){
      const [stage]=await replay(trial.project,artifact,[step(900)],resources);
      const values=stage.lines.map(l=>/^KOR\s+(-?\d+(?:\.\d+)?)$/.exec(l.text.trim())).filter(m=>m).map(m=>Number(m![1]));
      const offset=trial.index?-1.5:0.75;
      const passed=values.length===3&&[-5,0,18+seed%9].every((t,i)=>Math.abs(values[i]-t-offset)<0.001);
      return {passed,explanation:'Izlazi funkcije korekcija: '+values.join(', ')+' °C.'};
    }
    const temperatures=trial.yearProbe==='warming'?[25,28]:[28,25];
    const sensor=trial.project.circuit.components.find(c=>c.kind==='ds18b20');
    if(!sensor)return {passed:false,explanation:'Nedostaje DS18B20.'};
    const stages=await replay(trial.project,artifact,temperatures.map(t=>step(5000,{component:sensor.id,temperature:t})),resources);
    const passed=stages.every((s,i)=>{
      const t=temperatures[i],hot=t===28,last=s.readings.at(-1);
      return !!last && Object.values(s.frame?.oneWireDevices??{}).some(d=>d.readings?.some(r=>r.valid&&r.temperature===t))&&
        (last.led>0.35)===hot&&Math.abs((last.pulse??0)-(hot?2000:1000))<15;
    });
    return {passed,explanation:'Ponovljeni temperaturni slijed '+temperatures.join(' → ')+' °C.'};
  }
  if (trial.firstEvidence) {
    const sensor = trial.project.circuit.components.find(c => c.kind === 'ds18b20');
    const t = expectedTemperature(trial.index);
    const [stage] = await replay(trial.project, artifact,
      [step(4800, ...(trial.index && sensor ? [{ component: sensor.id, temperature: t }] : []))], resources);
    const rows = stage.lines.map(l => l.text.trim()).filter(Boolean);
    const passed = trial.index === 0
      ? rows.length >= 2 && rows.every(l => l === trial.firstEvidence) && trial.firstEvidence !== 'Pozdrav iz Labosa'
      : Object.values(stage.frame?.oneWireDevices ?? {}).some(d => d.powered && d.readings?.some(r => r.valid && r.temperature === t)) &&
        modelEvidence(trial.index, rows, stage.frame) === trial.firstEvidence;
    return { passed, explanation: passed ? trial.firstEvidence : 'Spremljeni dokaz ne odgovara ponovljenom pokusu.' };
  }
  if(trial.pilotTest){
    const [stage]=await replay(trial.project,artifact,[step(1000)],resources);
    const lines=stage.lines.map(l=>l.text.trim());
    const pattern=trial.pilotTest==='healthy'?'PROVJERA OK':'PROVJERA GRESKA';
    const calls=lines.filter(l=>l.startsWith('ULAZ ')).map(l=>Number(l.slice(5)));
    const passed=lines.filter(l=>l.startsWith('PROVJERA ')).join('')===pattern&&calls.includes(-55)&&calls.includes(125)&&calls.some(v=>v> -55&&v<125)&&calls.some(v=>v< -55||v>125);
    return {passed,explanation:passed?pattern:'Provjeri četiri ulaza i očekivani rezultat ispitnog programa.'};
  }
  if(trial.studentRun) {
    if(trial.studentRun==='provjera') {
      const [stage]=await replay(trial.project,artifact,[step(900)],resources);
      const lines=stage.lines.map(line=>line.text.trim()).filter(line=>line.startsWith('MJERA '));
      const conditions=[1,2,3].map(n=>lines.filter(line=>line.startsWith('MJERA '+n+' ')).join('')==='MJERA '+n+' 1');
      return {passed:conditions.every(Boolean),conditions,explanation:'Ponovljene su provjere S1, S2 i S3.'};
    }
    const a=trial.studentRun==='A', sensor=trial.project.circuit.components.find(c=>c.kind==='ds18b20');
    const temps=[23+seed%3,29+seed%3,23+seed%3];
    const steps=a ? temps.map(t=>step(3500,{component:sensor?.id??'ds1',temperature:t})) : [step(2100),step(3300),step(3100)];
    const states=await replay(trial.project,artifact,steps,resources);
    const passed=states.every((stage,i)=>stage.readings.length>0 && ((stage.readings.at(-1)!.led>.35)===(i===1)) &&
      (trial.pilotPulse!==undefined?Math.abs((stage.readings.at(-1)!.pulse??0)-(i===1?trial.pilotPulse:1200))<=8:
        (i!==1 || Math.abs((stage.readings.at(-1)!.pulse??0)-1700)<=30)));
    return {passed,explanation:passed?'Izmjereni su ciljna LED i impuls serva za sva tri dijela pokusa.':'Provjeri izlaze pri hladnom i toplom uzorku u A i nakon 3 i 7 sekundi u B.'};
  }
  if(trial.station && trial.key.endsWith('/'+trial.station.exercise)){
    const lab=await replayStation(trial.project,artifact,resources,trial.station);
    const conditions=stationConditions(lab.view,trial.index);
    return {passed:conditions.every(Boolean),conditions,explanation:'Ponovljeni su spremljeni program, radnje na nadzornoj stranici i mjerenje izlaza.'};
  }
  if (trial.mqtt && trial.key.endsWith('/'+trial.mqtt.exercise)) {
    const lab=await replayMqtt(trial.project,artifact,resources,trial.mqtt);
    const conditions=mqttConditions(lab.view);
    return {passed:conditions.every(Boolean),conditions,explanation:'Ponovno su izvedeni program, razmjena s brokerom i mjerenje izlaza.'};
  }
  if ((trial.version===2 || trial.version===3) && trial.network && trial.key==='iot/'+trial.network.exercise) {
    const lab=await replayHttp(trial.project,artifact,resources,trial.network);
    const conditions=id==='V2.2' ? timingConditions(lab.view,trial.index) : id==='V2.3' ? comparisonConditions(lab.view) : lab.conditions();
    return {passed:conditions.every(Boolean),conditions,explanation:'Ponovljene su spremljene razmjene i izmjereni izlazi sklopa.'};
  }
  const partial = partialLab(trial.key);
  if (partial && trial.version === rubricVersion(partial)) {
    const level = trial.index + 1;
    const perform = (steps: ReturnType<typeof step>[]) => replay(trial.project,artifact,steps,resources);
    let conditions: boolean[];
    if (partial === 'LV03' || partial === 'LV04' || partial === 'LV05') {
      const plan = sensorLab(partial,level,seed,true);
      conditions = sensorConditions(partial,level,await perform(plan.steps),plan.targets);
    } else {
      const plan = (n: number, active = false) => labScenario(partial,n,trial.project,seed,trial.label,active).steps;
      const release = [step(350,{component: 'tipka2', pressed: false}),step(1350,{component: 'pot',position: 100})];
      const stop = partial === 'LV14' && level >= 2;
      const steps = plan(level);
      if (stop) steps.push(...release);
      if (partial === 'LV12' && level === 2) steps.push(step(350,{component:'tipka4',pressed:true}));
      if (partial === 'LV16' && level === 3) {
        // After a successful restart, try Reset with ProtectionOK absent and Start released.
        steps.push(step(350,{component:'tipka4',pressed:false},{component:'tipka6',pressed:true},{component:'tipka7',pressed:true}));
      }
      const stages = await perform(steps);
      let alternate;
      if (level === 3 && stop) alternate = await perform([...plan(3,true),...release]);
      if (level === 3 && (partial === 'LV15' || partial === 'LV15B')) alternate = await perform(plan(1));
      conditions = hardwareConditions(partial,level,stages,seed,trial.label,alternate);
    }
    return {passed: conditions.every(Boolean), conditions, explanation: 'Simulator je ponovno izveo spremljeni program P' + level + '.'};
  }
  if (id === 'LV01' && lab && trial.version === 2) {
    const [stage] = await replay(trial.project, artifact, [step(6800)], resources);
    const {flags, observed} = measureLed(stage.readings, trial.index + 1, trial.ledProbe ? 2 : trial.index + 1);
    return {passed: trial.ledProbe ? flags[2] : flags.every(Boolean), conditions: flags, explanation: observed};
  }
  if (trial.functionProbe) {
    const [result]=await replay(trial.project,artifact,[step(650)],resources);
    const rows=result.lines.map(l=>l.text.trim()).filter(l=>l.startsWith('LV42 '));
    const expected=['LV42 0 0','LV42 1 1','LV42 2 0','LV42 3 1'];
    const passed=expected.every((line,i)=>rows[i]===line);
    return {passed,explanation:passed?'Funkcija zatvara, otvara i između pragova zadržava oba moguća prethodna stanja.':'Ispitaj odluka(27, zatvoreno) i odluka(27, otvoreno) te promjene na pragovima 26 i 28 °C.'};
  }
  const checkB = trial.index === 1 && ['V4.2', 'V4.3'].includes(id) && trial.libraryB !== false && !(id==='V4.2' && trial.version===2);
  const plan = lab
    ? labScenario(id as LabId, trial.index + 1, trial.project, seed, trial.label)
    : practiceScenario(id as ExerciseId, trial.index === 1, trial.project, trial.inputs, seed, checkB, trial.version);
  const stages = await replay(trial.project, artifact, plan.steps, resources);
  let passed = plan.check(stages);
  if (passed && lab && id === 'LV14' && trial.index === 2) {
    // STOP latches until reset. Restart the same program to test the second phase.
    const activeStop = labScenario('LV14', 3, trial.project, seed, trial.label, true);
    passed = activeStop.check(await replay(trial.project, artifact, activeStop.steps, resources));
  }
  return passed
    ? success
    : {
        passed: false,
        explanation: lab
          ? 'U pokusu P' +
            (trial.index + 1) +
            ' izmjereni izlazi ili ispis nisu ispunili uvjet uz podzadatak.'
          : 'Usporedi spremljeni sklop, ulaze i izlaz programa s opisom ovoga kriterija.'
      };
}
