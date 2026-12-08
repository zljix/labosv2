import {isEmbeddedTrial,embeddedTrial} from '../../src/grade4/iot/embeddedTrials';
import {isWorkshop} from '../../src/grade4/iot/definitions';
import {readWork,assessWork} from '../../src/grade4/iot/work';
import {runShared} from '../../src/grade4/iot/shared';
import {runData} from '../../src/grade4/iot/dataTrials';
import {webRealm} from './grade4-realm.mjs';
import {isExtension} from '../../src/grade4/extensionScenarios';
import {readExtensionWork,extensionResults} from '../../src/grade4/extensionWork';
import {isPlanPilot,assessPilot} from '../../src/grade4/planPilots';
import {isStation} from '../../src/dvosati/guide';
import {readStation,stationAssess} from '../../src/dvosati/station';
import { readTrials, assessHumidity } from '../../src/grade4/humidity';
import { readExperiments } from '../../src/grade4/experiments';
import { checkScenarioPair, checkSteps, checkTemperatureSamples } from './grade4-scenarios';
import {assessBus} from '../../src/grade4/touchBus';
import { assessCalibration } from './touch-calibration';
import {annualFocus} from '../../src/grade4/rubrics.js';
import { checkWeb, checkContinuation, checkIotOrmPair } from './grade4-web';
import { LimitError, StudentError } from './grade4-realm.mjs';

let body = '';
for await (const chunk of process.stdin) {
  body += chunk;
  if (body.length > 3600000) throw Error('Prevelika snimka učeničkih izvora.');
}
const { unit, path, seed, checkerVersion, document, previousBytes } = JSON.parse(body);
const w = document?.work;
async function assess() {
  if (
    document?.format !== 'labos-putanje4' ||
    document.version !== 1 ||
    document.target !== 'postaja4' ||
    w?.format !== 1 ||
    w.path !== path ||
    w.unit !== unit
  )
    return { status: 'program_error', message: 'Predana postaja ne odgovara putanji i vježbi.' };
  if (isWorkshop(unit)) {
    try {
      const work=readWork(unit,w.iotWork);
      const flags=await assessWork(unit,path,work,async(id,source,variant)=>{
        if(isEmbeddedTrial(id))return embeddedTrial(id,source,variant);
  if(id.startsWith('Z')) return runShared(id,source,variant);
        const realm=webRealm();
        return runData(id,source,variant,async job=>realm('execute',job));
      },4+(parseInt(seed.slice(0,8),16)%9));
      return {status:'evaluated',observations:flags.map(pass=>({pass,explanation:pass?'Potvrđeno ponovnim izvođenjem.':'Usporedi svoj program, očitanja i označeni redak s kriterijem.'}))};
    } catch(e) {
      if(e instanceof LimitError)return {status:'execution_limit',message:'Dosegnuto je ograničenje izvođenja.'};
      return {status:'program_error',message:String(e instanceof Error?e.message:e).slice(0,280)};
    }
  }
  if (isExtension(unit) || isPlanPilot(unit)) {
    try {
      const flags = isExtension(unit)
        ? extensionResults(unit,path,readExtensionWork(unit,path,w.traceWorksheet))
        : assessPilot(unit,w.source,readExperiments(w.experiments,false),w.inputs ?? {});
      return {status:'evaluated',observations:flags.map(pass=>({pass,
        explanation:pass?'Potvrđeno ponavljanjem pokusa.':'Provjeri spremljene postavke, trag i odgovor za ovaj kriterij.'}))};
    } catch { return {status:'program_error',message:'Postavke ili trag radionice nisu ispravni.'}; }
  }
  if(isStation(unit)){
    try{return {status:'evaluated',observations:stationAssess(unit,readStation(w.station,unit))};}
    catch{return {status:'program_error',message:'Nevaljan dnevnik pokusa.'};}
  }
  if (unit === 'Z5.3') {
    try {
      return {status:'evaluated',observations:assessHumidity(readTrials(w.trials), w.interpretation)};
    } catch {
      return {status:'program_error',message:'Dnevnik zahtjeva nije valjan.'};
    }
  }
  const web = unit.startsWith('I');
  if (
    !(web ? ['model', 'api', 'orm'] : ['source']).every(
      (k) => typeof w[k] === 'string' && w[k].length <= 150000,
    )
  )
    return { status: 'program_error', message: 'Provjeri izvore programa u predanoj reviziji.' };
  let pair;
  try {
    pair = readExperiments(w.experiments, web);
  } catch {
    return { status: 'program_error', message: 'Zapisi pokusa A ili B imaju nevaljan oblik.' };
  }
  const n = 1 + (parseInt(seed.slice(0, 8), 16) % 19);
  try {
    if(unit==='Z1.3')return {status:'evaluated',observations:assessBus(path,w.source,pair,w.inputs??{})};
    if (unit === 'Z1.4') return {status: 'evaluated', observations: assessCalibration(path, w.source, pair, w.inputs ?? {})};
    if(unit==='Z2.2' && checkerVersion==='30A.1') return {status:'evaluated',observations:checkTemperatureSamples(w.source,pair,n)};
    if(unit==='I6.1')return {status:'evaluated',observations:checkContinuation(w,pair,previousBytes)};
    if(web){
      const recorded=checkIotOrmPair(unit,w,pair,n);
      if(recorded)return {status:'evaluated',observations:recorded};
    }
    const focus=annualFocus(unit),topic=focus===undefined?unit:unit.split('.')[0];
    const observations = web
      ? checkWeb(topic, w, pair, n, focus!==undefined)
      : [...checkSteps(topic, w.source, n), checkScenarioPair(topic, w.source, pair, unit)];
    const evidence = observations[3];
    if(focus!==undefined){
      const recorded=Boolean(evidence.ran), varied=Boolean(evidence.varied);
      return {status:'evaluated',observations:[
        {pass:recorded,explanation:recorded?'Pokus je ponovljen.':'Zabilježi pokus A ili B.'},
        recorded?observations[focus]:{pass:false,explanation:'Za provjeru ishoda najprije izvedi i zabilježi pokus.'},
        {pass:varied,explanation:varied?'Izvedena su dva različita pokusa.':'Zabilježi dva različita pokusa, uz završni program u B.'},
        evidence]};
    }
    for (const i of [0, 1, 2]) {
      if (i === 0 ? evidence.ran : evidence.varied) continue;
      observations[i] = {
        pass: false,
        explanation:
          i === 0
            ? 'Zabilježi barem jedan pokus koji se može ponovno izvesti.'
            : 'Za ovaj kriterij zabilježi različite pokuse A i B. Program u B mora odgovarati predanoj reviziji.',
      };
    }
    return { status: 'evaluated', observations };
  } catch (e) {
    if (e instanceof LimitError)
      return { status: 'execution_limit', message: 'Program je dosegnuo ograničenje izvođenja ili izlaza.' };
    if (e instanceof StudentError)
      return { status: 'program_error', message: 'Izvor se nije mogao izvršiti. ' + e.message.slice(0, 280) };
    throw e;
  }
}
process.stdout.write(JSON.stringify(await assess()));
