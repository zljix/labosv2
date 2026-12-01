import {isStation} from '../../src/dvosati/guide';
import {readStation,stationAssess} from '../../src/dvosati/station';
import { readTrials, assessHumidity } from '../../src/grade4/humidity';
import { readExperiments } from '../../src/grade4/experiments';
import { checkScenarioPair, checkSteps } from './grade4-scenarios';
import { checkWeb } from './grade4-web';
import { LimitError, StudentError } from './grade4-realm.mjs';

let body = '';
for await (const chunk of process.stdin) {
  body += chunk;
  if (body.length > 2100000) throw Error('Prevelika snimka učeničkih izvora.');
}
const { unit, path, seed, document } = JSON.parse(body);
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
    const observations = web
      ? checkWeb(unit, w, pair, n)
      : [...checkSteps(unit, w.source, n), checkScenarioPair(unit, w.source, pair)];
    const evidence = observations[3];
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
