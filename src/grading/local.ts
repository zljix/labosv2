import {readSchoolAssignment} from '../platform/SchoolAssignment';
import {assessYearTopic} from '../putanje/yearTrials';
import {assessYear} from '../putanje/yearGrading';
import {annualContext} from '../putanje/yearProject';
import {nativeId} from '../dvosati/native';
import {assessNative} from './pilotNative';
import {stationVersion,stationBuildPaths} from '../network/stationLab';
import {mqttVersion} from '../network/mqttLab';
import {courseBuildPaths} from '../network/coursePrograms';
import {isHttpExercise} from '../network/httpLab';
import { buildFile, validateArtifact } from '../../public/arduino-contract.mjs';
import { cachedBuild, rememberBuild } from '../runtime/arduinoBuild';
import { compileBrowserS3 } from '../runtime/offlineS3';
import { OFFLINE_AVR, OfflineCompileTask, loadOffline, offlineInput, prefersOffline } from '../runtime/offlineAvr';
import { readPackageFile } from '../../prototypes/avr-offline/package.mjs';
import type { ArduinoCompiler } from '../runtime/useArduinoCompiler';
import { validateResult } from '../../prototypes/avr-offline/compiler.mjs';
import type { Project } from '../project/model';
import { appAsset } from '../platform/assets';
import { practices, type ExerciseId } from '../lessons/collectionPlans';
import { assessCollection, type CheckResult, type Trial } from './collections';
export const localBuildFile = (lab: boolean, i: number) =>
  lab ? 'P' + (i + 1) + '-build.json' : ['pokus-prije-build.json', 'pokus-poslije-build.json','pokus-povratak-build.json'][i];

export async function captureBuild(p: Project, raw?: string) {
  if (p.language !== 'arduino-cpp') return;
  for (const item of [raw, p.files[buildFile(p)]]) {
    if (item)
      try {
        const value = JSON.parse(item);
        try {
          return await validateArtifact(p, value);
        } catch {
          if (OFFLINE_AVR) return await validateResult(offlineInput(p), value);
        }
      } catch {
        /* Try a different source-bound compilation. */
      }
  }
  const existing = await cachedBuild(p);
  if (existing) return existing;
  if (OFFLINE_AVR && p.runtimeProfile.id === 'arduino-avr')
    try {
      return await loadOffline(p);
    } catch {}
}
async function localTrial(
  t: Trial,
  original: Project,
  seed: number,
  signal: AbortSignal,
  compiler?: Pick<ArduinoCompiler, 'compile' | 'cancel' | 'mode' | 'connection'>
): Promise<CheckResult> {
  const [group, id] = t.key.split('/');
  let artifact: any;
  if (t.project.language === 'arduino-cpp') {
    const raw = original.files[localBuildFile(group === 'urs-lv', t.index)];
    artifact =
      (await captureBuild(t.project, raw)) ||
      (await captureBuild(t.project, original.files[buildFile(original)]));
    if (!artifact) {
      const rig = group === 'urs-lv' ? null : practices[id as ExerciseId].rig;
      const paths =
        (t.version===3 && /^(iot|us)\/V4\.[23]$/.test(t.key)) ? ['pokusi/biblioteka/pocetni-a.json','pokusi/biblioteka/pocetni-b.json'] : stationVersion(t.key)===t.version ? stationBuildPaths(id) : mqttVersion(t.key)===t.version && (id!=='V2.3' || t.index===1) ? ['pokusi/mqtt/pocetni.json'] : isHttpExercise(id) && (t.version===2 || t.version===3) ? courseBuildPaths(id,t.index,t.version) : rig === 'network'
          ? ['', '-mqtt', '-tcp'].map((s) => 'pokusi/network/pocetni' + s + '.json')
          : rig
            ? ['pokusi/' + rig + '/pocetni.json']
            : ['zbirke/urs-lv/' + id + '/pocetni.avr.json'];
      for (const path of paths) {
        const response = await fetch(appAsset(path), { signal });
        if (response.ok) {
          const value = await response.json();
          try {
            artifact = await validateArtifact(t.project, value);
            break;
          } catch {}
        }
      }
    }
    if (!artifact && (t.yearProbe || t.ledProbe || t.libraryB === false || t.functionProbe || t.studentRun || t.firstEvidence || t.pilotTest)) {
      signal.throwIfAborted();
      const avr=t.project.runtimeProfile.id==='arduino-avr';
      const bound=original.files['school-attempt.json'];
      const offlineAvr=avr && OFFLINE_AVR && !bound && prefersOffline(original);
      const offlineS3=!avr && !bound && typeof __OFFLINE_S3__!=='undefined' && __OFFLINE_S3__ && compiler?.connection!=='connected' && compiler?.mode!=='school';
      const base=new URL(appAsset('offline-avr/'),location.href).href;
      const task=offlineAvr?new OfflineCompileTask(()=>new Worker(base+'worker.js'),60000,name=>readPackageFile(name,base)):undefined;
      const cancel=()=>{if(task)task.cancel();else if(!offlineS3)compiler?.cancel();};
      signal.addEventListener('abort',cancel,{once:true});
      try {
        if(task) artifact=await task.compile(t.project);
        else if(offlineS3) artifact=await compileBrowserS3(t.project,signal,()=>{});
        else if(compiler) {
          const input=bound?{...t.project,files:{...t.project.files,'school-attempt.json':bound}}:t.project;
          artifact=(await compiler.compile(input)).artifact;
        } else throw Error('Za probnu kopiju uključi prevoditelj za '+(avr?'Nano.':'ESP32-S3.'));
        if(!task) await rememberBuild(t.project,artifact);
      } finally {signal.removeEventListener('abort',cancel);}
    }
    if (!artifact)
      throw Error(
        'Nedostaje prijevod za ' +
          (group === 'urs-lv' ? 'P' + (t.index + 1) : t.index ? 'izmijenjeni pokus' : 'početni pokus') +
          '. Prevedi tu inačicu i ponovno je spremi. Školski provjeravač prevodi spremljeni izvor.'
      );
  }
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./trialWorker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(Error('Provjera je prekinuta.'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(Error('Provjera je dosegla vremensko ograničenje. Bodovi za ovu provjeru nisu dodijeljeni.'));
    }, 90000);
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = () => {
      cleanup();
      reject(Error('Provjeravač se nije mogao pokrenuti.'));
    };
    worker.onmessage = ({ data }) => {
      cleanup();
      if (data.result) resolve(data.result);
      else reject(Error(data.error));
    };
    worker.postMessage({ trial: t, artifact, seed });
  });
}
export async function localAssessment(key: string, p: Project, signal: AbortSignal, version: number, compiler?: Pick<ArduinoCompiler, 'compile' | 'cancel' | 'mode' | 'connection'>) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const year=annualContext(p);
  if(year)return assessYear(year.key,p,(parent,part,v)=>{
    const original=p.files['school-attempt.json']?{...part,files:{...part.files,'school-attempt.json':p.files['school-attempt.json']}}:part;
    return assessYearTopic(year.lesson.id,parent,part,t=>localTrial(t,original,seed,signal,compiler),v,seed);
  });
  const pilot=nativeId(p);
  if(pilot){const report=await assessNative(key.split('/')[0]+'/'+pilot,p,t=>localTrial(t,p,seed,signal,compiler),seed,version,!readSchoolAssignment(p)?.task?.rubric?.profileId?.startsWith('28E-'));if(!report.criteria)throw Error(report.message);return {...report,criteria:report.criteria,maxPoints:10};}
  return assessCollection(key, p, (t) => localTrial(t, p, seed, signal, compiler), version);
}
