import {nativeId,parent} from '../dvosati/native';
import {studentCriteria, studentInstructions, studentResults} from './studentLibrary';
import {benchGroup, benchResults, benchGoals} from './benchEvidence';
import {partialLab, rubricVersion, ursRubrics, type PartialLab} from './ursRubrics';
import {stationDetails,stationCriteria,stationChecks} from '../network/stationCourse';
import {networkCriterionId} from '../network/unit2Sections';
import {stationVersion,stationExercise,type StationId,type StationRecipe} from '../network/stationLab';
import {mqttVersion,mqttExercise,type MqttId,type MqttRecipe} from '../network/mqttLab';
import {mqttDetails,mqttChecks,mqttCriteria} from '../network/mqttCourse';
import {advancedExercise,courseChecks,courseDetails,courseCriteria} from '../network/httpCourse';
import {httpConditions,httpAnswers,httpQuestion,readRecipe,type Recipe} from '../network/httpLab';
import {libraryChanges,libraryFunctionProbe} from './libraryPractice';
import type { Project } from '../project/model';
import { practices, type ExerciseId } from '../lessons/collectionPlans';
import type { LabId } from '../lessons/ursLab';
import sheets from '../lessons/ursLabSheets.json';
import { practiceCriteria } from './practiceCriteria';
import { ledConditions, ledEvidence, ledLoopProbe } from './ledRubric';
import { usesDisplayLabel, labelInstruction } from './displayLabel';
import { labHints } from './labCriteria';
import { labSnapshot, responseFile, savedTrial } from './snapshot';

export const collectionChecker = '26C.1';
export function currentCollectionVersion(key: string) {
  const lv = partialLab(key);
  if (lv) return rubricVersion(lv);
  if (benchGroup(key)) return 2;
  if (/^(iot|us)\/V4\.[23]$/.test(key)) return 3;
  return stationVersion(key) || mqttVersion(key) || ((['urs-lv/LV01', 'urs-lv/LV02', 'urs-lv/LV07', 'iot/V2.1','iot/V2.2','iot/V2.3'].includes(key) || /^(iot|us)\/V4\.[23]$/.test(key)) ? 2 : 1);
}
export function projectCollectionVersion(key: string, p: Project, profileId?: string) {
  const current=currentCollectionVersion(key);
  if (key && profileId) {
    const pilot=nativeId(p);
    if(pilot==='C4-05'&&profileId==='29B-'+key.split('/')[0]+'-C4-05@2'&&key.endsWith('/'+parent[pilot]))return current;
    if(pilot&&profileId===(pilot==='C1-01'?'29A-':'28E-')+key.split('/')[0]+'-'+pilot+'@1'&&key.endsWith('/'+parent[pilot]))return current;
    const prefix='26C-'+key.replace('/','-')+'@';
    for(let v=1;v<=current;v++) if(profileId===prefix+v)return v;
    return 0;
  }
  if(current===1)return 1;
  try { const v=JSON.parse(p.files['zbirka.json']).gradingVersion??1;return Number.isInteger(v) && v>=1 && v<=current?v:0; }
  catch { return 1; }
}
export interface Criterion {
  id: string;
  description: string;
  maxPoints: number;
}
export interface CheckResult {
  passed: boolean;
  conditions?: boolean[];
  explanation: string;
}
export interface Trial {
  key: string;
  index: number;
  project: Project;
  inputs: Record<string, any>;
  label: string;
  network?: Recipe;
  mqtt?: MqttRecipe;
  station?: StationRecipe;
  libraryB?: boolean;
  ledProbe?: boolean;
  functionProbe?: boolean;
  pilotTest?:'healthy'|'fault';
  pilotPulse?:number;
  yearProbe?:'correction'|'warming'|'cooling';
  firstEvidence?: string;
  studentRun?: 'A'|'B'|'provjera';
  version?: number;
}
export const success: CheckResult = {
  passed: true,
  explanation: 'Potvrđeno ponovnim izvođenjem spremljenog pokusa.'
};
// Published criteria are part of the signed school assignment, even after worksheet edits.
const originalFirstTask: Partial<Record<LabId, string>> = {
  LV01: 'Promijeni PAUSE_MS s 500 na 200, ponovno prenesi program i zapiši kako se promijenilo treperenje.',
  LV15B: 'Postavi broj impulsa za četvrtinu okretaja prema stvarnom motoru. Ako broj nije cijeli, navedi zaokruživanje i očekivani kut.',
};

export function collectionProfile(key: string, version = currentCollectionVersion(key)) {
  const [track, id] = key.split('/');
  const lab = track === 'urs-lv',
    lesson = id as ExerciseId,
    lv = id as LabId;
  if (lab ? !Object.hasOwn(sheets, id) : !['iot', 'us'].includes(track) || !Object.hasOwn(practices, id))
    throw Error('Nepoznata vježba.');
  if (version===3 && /^(iot|us)\/V4\.[23]$/.test(key)) return {
    id:'26C-'+track+'-'+id+'@3', taskKey:key, kind:'collection', targets:['micropython','s3-cpp'],
    title:id+' · Učenička biblioteka S1–S3',instructions:studentInstructions,criteria:studentCriteria,checkerVersion:'28C.1',
    contract:{family:'collection',version,taskKey:key,scenario:{source:'student-library'},
      limits:{cpuSecondsPerTrial:58,outputBytes:1048576,wallMsPerTrial:65000},evidence:studentCriteria.map(c=>c.description)}};
  const bench = benchGroup(key);
  if (bench && version === 2) {
    const goals = benchGoals[bench], base = practiceCriteria[lesson];
    const criteria = [
      {id:'pocetni',maxPoints:2,description:base.baseline}, {id:'mjerenje',maxPoints:1,description:goals[0]},
      {id:'izmjena',maxPoints:3,description:base.change}, {id:'usporedba',maxPoints:2,description:goals[1]},
      {id:'tumacenje',maxPoints:2,description:base.question}];
    return {id:'26C-'+track+'-'+id+'@2',taskKey:key,kind:'collection',targets:['micropython','s3-cpp'],
      title:id+' · Mjerna postaja i program',instructions:goals.join(' '),criteria,checkerVersion:'28C.1',
      contract:{family:'collection',version,taskKey:key,scenario:{source:'saved-trials-and-bench'},
        limits:{cpuSecondsPerTrial:58,outputBytes:1048576,wallMsPerTrial:65000},evidence:criteria.map(c=>c.description)}};
  }
  const partial = partialLab(key);
  if (partial && version === rubricVersion(partial)) {
    const criteria = ursRubrics[partial].flatMap((row, level) => row.map((description, index) => ({
      id: 'P' + (level + 1) + '.' + (index + 1), maxPoints: 1, description: 'P' + (level + 1) + ' · ' + description
    })));
    return {
      id: '26C-urs-lv-' + partial + '@' + version, taskKey: key, kind: 'collection',
      targets: [partial === 'LV16' ? 'micropython' : 'nano'], title: partial + ' · ' + sheets[partial].title,
      instructions: 'Spremi svaku inačicu zasebno. Simulator provjerava tri uvjeta za P1, tri za P2 i četiri za P3. Svaki potvrđeni uvjet donosi jedan bod.',
      criteria, checkerVersion: '26M.1',
      contract: {family: 'collection', version, taskKey: key, scenario: {source: 'saved-trials'},
        limits: {cpuSecondsPerTrial: 58, outputBytes: 1048576, wallMsPerTrial: 65000},
        evidence: [...labHints[partial], ...criteria.map(c => c.description)]}
    };
  }
  if(version>0 && version===stationVersion(key)){
    const topic=id as StationId,d=stationDetails[topic];
    return {id:'26C-'+track+'-'+id+'@'+version,taskKey:key,kind:'collection',targets:['micropython','s3-cpp'],
      title:id+' · '+d.title,instructions:d.steps.join(' '),criteria:stationCriteria(topic),checkerVersion:'26H.1',
      contract:{family:'collection',version,taskKey:key,scenario:{source:'saved-trials'},limits:{cpuSecondsPerTrial:58,outputBytes:1048576,wallMsPerTrial:65000},
        evidence:[...d.criteria,d.question,...d.answers]}};
  }
  if(version>0 && version===mqttVersion(key)){
    const topic=id as MqttId,d=mqttDetails[topic];
    return {id:'26C-'+track+'-'+id+'@'+version,taskKey:key,kind:'collection',targets:['micropython','s3-cpp'],
      title:id+' · '+d.title,instructions:d.steps.join(' '),criteria:mqttCriteria(topic),checkerVersion:'26G.1',
      contract:{family:'collection',version,taskKey:key,scenario:{source:'saved-trials'},limits:{cpuSecondsPerTrial:58,outputBytes:1048576,wallMsPerTrial:65000},
        evidence:[...d.criteria,d.question,...d.answers]}};
  }
  const revised = version === 2 && currentCollectionVersion(key) >= 2;
  const course = revised ? advancedExercise(key) : undefined;
  const details = course && courseDetails[course];
  const http = revised && key==='iot/V2.1';
  const led = revised && id === 'LV01';
  const library = revised && !lab && Object.hasOwn(libraryChanges,id);
  const changed = library ? libraryChanges[id] : lab ? '' : practiceCriteria[lesson].change;
  const criteria: Criterion[] = course ? courseCriteria(course) : http ? [...httpConditions.map((description,i)=>({
    id:networkCriterionId(i),maxPoints:1,description
  })),{id:'tumacenje',maxPoints:2,description:httpQuestion}] : led ? ledConditions.flatMap((row, level) => row.map((description, i) => ({
    id: 'P' + (level + 1) + '.' + (i + 1), maxPoints: 1, description: 'P' + (level + 1) + ' · ' + description
  }))) : lab
    ? sheets[lv].tasks.map((text, i) => ({
        id: 'P' + (i + 1),
        maxPoints: [3, 3, 4][i],
        description: 'P' + (i + 1) + ' · ' + (version === 1 && i === 0 ? originalFirstTask[lv] ?? text : text)
      }))
    : [
        practiceCriteria[lesson].baseline,
        changed,
        practiceCriteria[lesson].question
      ].map((description, i) => ({
        description,
        id: ['pocetni', 'izmjena', 'tumacenje'][i],
        maxPoints: [3, 5, 2][i]
      }));
  const instructions = details ? details.instructions : http ? 'U Mreži poveži tri uzorka, pošalji OPEN, CLOSE i AUTO te spremi pokus. Provjeravač izvodi spremljeni program s istim radnjama i ulazima.' : led
    ? 'Spremi P1, P2 i P3. Svaki potvrđeni uvjet vrijedi jedan bod. Provjeravač mjeri D13. Za zadnji bod u probnoj kopiji mijenja broj treptaja s tri na dva i ponovno izvodi program.'
    : library ? changed : revised ? labelInstruction(id) + ' Oznaka za provjeru sprema se uz P1.' : lab
    ? 'Spremi inačice P1, P2 i P3. Svaka se izvodi zasebno prema uvjetima uz podzadatak.'
    : 'Zabilježi početni i izmijenjeni pokus te odgovori na pitanje za bodovanje. Provjeravač izvodi obje spremljene inačice u simulatoru.';
  return {
    id: '26C-' + track + '-' + id + '@' + (revised ? 2 : 1),
    taskKey: key,
    kind: 'collection',
    targets: lab ? [id === 'LV16' ? 'micropython' : 'nano'] : ['micropython', 's3-cpp'],
    title: details ? id + ' · ' + details.title : http ? 'V2.1 · mjerenje, naredba i potvrda u HTTP-u' : led ? 'LV01 · pojedinačni bodovi za D13' : library ? (id==='V4.2'?'Provjera funkcije u biblioteci':'Ponovna uporaba biblioteke u A i B') : revised ? 'Provjera P1–P3 sa spremljenom oznakom' : lab ? 'Provjera programa P1–P3' : 'Provjera pokusa i tumačenja',
    instructions,
    criteria,
    checkerVersion: details ? '26F.1' : http ? '26E.1' : revised ? '26D.1' : collectionChecker,
    contract: {
      family: 'collection',
      version: revised ? 2 : 1,
      taskKey: key,
      scenario: { source: 'saved-trials' },
      limits: { cpuSecondsPerTrial: 58, outputBytes: 1048576, wallMsPerTrial: 65000 },
      evidence: details ? [...details.criteria,details.question,...details.answers] : http ? [...httpConditions,httpQuestion,...httpAnswers] : led ? ledEvidence : revised && lab ? [labHints[lv][0] + ' ' + labelInstruction(id), ...labHints[lv].slice(1)] : lab
        ? labHints[lv]
        : [
            practiceCriteria[lesson].baseline,
            changed,
            practiceCriteria[lesson].question,
            ...practiceCriteria[lesson].choices
          ]
    }
  };
}
export function answerChoices(id: ExerciseId, p?: Project) {
  const course = advancedExercise('iot/'+id);
  const mqtt=p && mqttExercise(p);
  const station=p&&stationExercise(p);
  const q = station ? {choices:stationDetails[station].answers} : mqtt ? {choices:mqttDetails[mqtt].answers} : course && p && projectCollectionVersion('iot/'+id,p)===2 ? {choices:courseDetails[course].answers} : p && id==='V2.1' && projectCollectionVersion('iot/V2.1',p)===2 ? {choices:httpAnswers} : practiceCriteria[id];
  const options = q.choices.map((text, i) => ({text, value: String(i + 1)}));
  if (!p) return options;
  try {
    if (JSON.parse(p.files['zbirka.json']).answerOrder !== 1) return options;
    // The local editing copy gets a new id when a school attempt is reopened.
    const identity = JSON.parse(p.files['school-attempt.json'] || '{}').projectId || p.id;
    let hash = 2166136261;
    for (const c of id + '/' + identity) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    for (let i = options.length - 1; i > 0; i--) {
      const j = (hash >>> 0) % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
      hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    }
  } catch { /* Earlier attempts retain the published order. */ }
  return options;
}
type Run = (trial: Trial) => Promise<CheckResult>;
async function assessLed(p: Project, profile: ReturnType<typeof collectionProfile>, run: Run) {
  const checks = [];
  let offset = 0;
  for (const [index, row] of ledConditions.entries()) {
    let project: Project | undefined;
    try { project = labSnapshot(p, index + 1, false); } catch { /* Report only the damaged capture. */ }
    let flags: boolean[] = [], explanation = 'Spremi čitljivu inačicu programa za P' + (index + 1) + '.';
    let loopEvidence = 'U spremljenom programu provjeri uporabu konstante u for-petlji.';
    if (project) {
      const trial = {key: profile.taskKey, index, project, version: 2, inputs: {}, label: ''};
      const result = await run(trial);
      flags = [...(result.conditions ?? [])];
      explanation = result.explanation;
      if (index === 2 && flags[0]) {
        const probe = ledLoopProbe(project);
        if (probe) {
          const verified = await run({...trial, project: probe, ledProbe: true});
          flags[3] = verified.passed;
          loopEvidence = 'Kontrolni pokus s dva treptaja. ' + verified.explanation;
        }
      }
    }
    for (let i = 0; i < row.length; i++) {
      const c = profile.criteria[offset++], passed = flags[i] === true;
      checks.push({...c, passed, points: Number(passed), explanation: project && index === 2 && i === 3 ? loopEvidence : explanation});
    }
  }
  return collectionReport(checks);
}
async function assessUrs(id: PartialLab, p: Project, profile: ReturnType<typeof collectionProfile>, run: Run) {
  const checks = [];
  for (const [index, row] of ursRubrics[id].entries()) {
    const level = index + 1;
    let project: Project | undefined, label = '';
    try {
      project = labSnapshot(p,level,id === 'LV16');
      if (index === 0 && usesDisplayLabel(id)) label = String(JSON.parse(p.files['P1-sklop.json'] || '{}').displayLabel ?? '').slice(0,20);
    } catch { project = undefined; }
    const result = project && await run({key: profile.taskKey, index, project, label, version: rubricVersion(id), inputs: {}});
    for (const [i, description] of row.entries()) {
      const c = profile.criteria[3 * index + i];
      const passed = result?.conditions?.[i] === true;
      const explanation = !result ? 'Spremi čitljivu inačicu programa za P' + level + '.'
        : !result.conditions ? result.explanation
        : passed ? 'Potvrđeno u simulaciji.' : 'Ponovi pokus i provjeri ovaj uvjet. ' + description;
      checks.push({...c, passed, points: Number(passed), explanation});
    }
  }
  return collectionReport(checks);
}
function collectionReport(checks: (Criterion & {passed: boolean; points: number; explanation: string})[]) {
  return {status: 'evaluated', points: checks.reduce((n,c) => n+c.points, 0), maxPoints: 10, criteria: checks,
    message: 'Bodovi se odnose na spremljene pokuse i njihove objavljene kriterije.'};
}
export async function assessCollection(key: string, p: Project, run: Run, version = currentCollectionVersion(key), seed=17) {
  const bench = benchGroup(key) && version === 2;
  const profile = collectionProfile(key, bench ? 1 : version),
    [track, id] = key.split('/'),
    lab = track === 'urs-lv';
  if(version===3 && /^(iot|us)\/V4\.[23]$/.test(key)) {
    const flags=await studentResults(key,p,run,seed);
    return collectionReport(studentCriteria.map((c,i)=>({...c,passed:flags[i],points:flags[i]?c.maxPoints:0,
      explanation:flags[i]?'Potvrđeno izvođenjem spremljene biblioteke.':c.description})));
  }
  const course = advancedExercise(key);
  if (version>0 && stationVersion(key)===version) return collectionReport(await stationChecks(key,p,run,version));
  if (version>0 && mqttVersion(key)===version) return collectionReport(await mqttChecks(key,p,run,version));
  if (course && version===2) return collectionReport(await courseChecks(course,p,run));
  if (key==='iot/V2.1' && version===2) {
    let saved: ReturnType<typeof savedTrial>, network: Recipe | undefined;
    try {
      saved=savedTrial(p,0);
      network=readRecipe(JSON.parse(p.files['pokus-prije.json']).network,p);
    } catch { /* The answer can still be assessed when a capture is incomplete. */ }
    const result=saved && network ? await run({key,index:0,...saved,network,version,label:''}) : undefined;
    return collectionReport(profile.criteria.map((c,i)=>{
      const answer=c.id==='tumacenje';
      const passed=answer ? p.files[responseFile]==='3' : result?.conditions?.[i]===true;
      const explanation=answer ? (passed?'Uređaj je potvrdio obradu.':'Usporedi odgovor na klik s potvrdom uređaja.')
        : !result ? 'U prikazu Mreža spremi svoj pokus.' : passed ? 'Potvrđeno ponovnim izvođenjem.' : 'U spremljenom pokusu nedostaje dokaz za ovaj kriterij.';
      return {...c,passed,points:passed?c.maxPoints:0,explanation};
    }));
  }
  const partial = partialLab(key);
  if (partial && version === rubricVersion(partial)) return assessUrs(partial, p, profile, run);
  if (id === 'LV01' && version === 2) return assessLed(p, profile, run);
  let before: ReturnType<typeof savedTrial>;
  if (!lab)
    try {
      before = savedTrial(p, 0);
    } catch {
      /* A damaged capture only affects criteria that need it. */
    }
  const checks = [];
  for (const [i, c] of profile.criteria.entries()) {
    let result: CheckResult;
    if (!lab && i === 2) {
      const ok = p.files[responseFile] === String(practiceCriteria[id as ExerciseId].answer + 1);
      result = {
        passed: ok,
        explanation: ok
          ? 'Tumačenje rezultata je točno.'
          : 'Odaberi tumačenje i usporedi ga s opažanjem iz pokusa.'
      };
    } else {
      let snapshot: ReturnType<typeof savedTrial>;
      try {
        if (lab) {
          const project = labSnapshot(p, i + 1, id === 'LV16');
          if (project) snapshot = { project, inputs: {} };
        } else snapshot = i === 0 ? before : savedTrial(p, i);
      } catch {
        /* Invalid evidence belongs only to this criterion. */
      }
      if (!snapshot)
        result = {
          passed: false,
          explanation: lab
            ? 'Spremi čitljivu inačicu programa za P' + (i + 1) + '.'
            : 'Zabilježi ' + (i ? 'izmijenjeni' : 'početni') + ' pokus u ovoj vježbi.'
        };
      else {
        const trial = {
          key,
          index: i,
          ...snapshot,
          version,
          label: version === 2 && usesDisplayLabel(id) && i === 0
            ? String(JSON.parse(p.files['P1-sklop.json'] || '{}').displayLabel ?? '').slice(0, 20)
            : p.files['oznaka-prikaza.txt']?.trim().slice(0, 22) ?? ''
        };
        result = await run(trial);
        if (result.passed && i===1 && id==='V4.2' && version===2) {
          result=await run({...trial,project:libraryFunctionProbe(trial.project),functionProbe:true});
        } else if (result.passed && i === 1 && ['V4.2', 'V4.3'].includes(id)) {
          if (!before)
            result = {
              passed: false,
              explanation: 'Za usporedbu programa A i B spremi i početni program A.'
            };
          else {
            const lib = p.language === 'micropython' ? 'ventil.py' : 'ventil.h';
            const a = {
              ...before.project,
              files: { ...before.project.files, [lib]: trial.project.files[lib] }
            };
            result = await run({ ...trial, project: a, libraryB: false });
          }
        }
        if (result.passed && i === 1 && id === 'V3.6') {
          const parts = before?.project.circuit.components;
          if (
            !parts ||
            !trial.project.circuit.components.some((c) =>
              parts.some((b) => b.id === c.id && (b.x !== c.x || b.y !== c.y))
            )
          )
            result = {
              passed: false,
              explanation: 'Premjesti komponentu i sačuvaj električne veze iz početnog pokusa.'
            };
        }
      }
    }
    checks.push({ ...c, ...result, points: result.passed ? c.maxPoints : 0 });
  }
  if (bench) {
    const accepted=benchResults(key,p), rubric=collectionProfile(key,2);
    const results=[checks[0],{passed:accepted[0]},checks[1],{passed:accepted[1]},checks[2]];
    return collectionReport(rubric.criteria.map((criterion,i)=>{
      const result=results[i], passed=result.passed;
      return {...criterion,passed,points:passed?criterion.maxPoints:0,
        explanation:'explanation' in result ? String(result.explanation) : passed ? 'Potvrđeno iz ulaza i sklopa u spremljenom zapisniku.' : criterion.description};
    }));
  }
  return collectionReport(checks);
}
