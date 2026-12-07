import {isWorkshop} from '../../src/grade4/iot/definitions';
import {isExtension} from '../../src/grade4/extensionScenarios';
import {isPlanPilot} from '../../src/grade4/planPilots';
import {isStation} from '../../src/dvosati/guide';
import { resolve } from 'node:path';
import { runSandbox, sandboxCommand } from './sandbox.mjs';
interface Rule {
  id: string;
  description: string;
  maxPoints: number;
}
export async function gradeStation(
  job: any,
  profile: { taskKey: string; criteria: Rule[] },
  root: string,
  timeoutMs?: number,
) {
  const [path, unit] = profile.taskKey.split('/');
  try {
    const doc = JSON.parse(job.projectJson);
    // The test runner receives only source and reproducible inputs. Client scores,
    // database files, Word, logs and recorded output are never assessment inputs.
    const { format, source, model, api, orm, experiments } = doc.work ?? {};
    const payload = {
      path,
      unit,
      seed: job.seed,
      checkerVersion: job.checkerVersion,
      ...(unit==='I6.1'?{previousBytes:job.previousBytes ?? doc.work?.importedStart}:{}),
      document: {
        format: doc.format,
        version: doc.version,
        target: doc.target,
        work: { format, path: doc.work?.path, unit: doc.work?.unit, source, model, api, orm, experiments,
          ...(isWorkshop(unit) ? {iotWork:doc.work.iotWork && {...doc.work.iotWork,captures:Object.fromEntries(Object.entries(doc.work.iotWork.captures??{}).map(([k,c]:[string,any])=>[k,{source:c?.source,rows:[]}]))}} : {}),
          ...(isExtension(unit) ? {traceWorksheet:doc.work.traceWorksheet} : {}),
          ...((['Z1.3', 'Z1.4'].includes(unit) || isPlanPilot(unit)) ? {inputs: doc.work.inputs} : {}),
          ...(isStation(unit)?{station:doc.work.station}:{}),
          ...(unit === 'Z5.3' ? {trials: doc.work.trials, interpretation: doc.work.interpretation} : {}) },
      },
    };
    const result: any = await runSandbox(
      sandboxCommand(root, resolve(root, '.build/school-grader/grade4-child.mjs'), {
        bounded: true,
        cpuSeconds: 30,
      }),
      payload,
      timeoutMs ?? 35000,
    );
    if (result.status === 'execution_limit')
      return { status: result.status, points: null, message: result.message };
    if (
      result.status !== 'program_error' &&
      (result.status !== 'evaluated' ||
        !Array.isArray(result.observations) ||
        result.observations.length !== profile.criteria.length)
    )
      throw Error('Nevaljan nalaz izolirane postaje.');
    const criteria = profile.criteria.map((c, i) => {
      const o = result.observations?.[i],
        passed = result.status === 'evaluated' && o?.pass === true;
      return {
        ...c,
        passed,
        points: passed ? c.maxPoints : 0,
        explanation: result.message ?? String(o?.explanation ?? '').slice(0, 450),
      };
    });
    return {
      status: result.status,
      criteria,
      points: criteria.reduce((n, c) => n + c.points, 0),
      maxPoints: 10,
      ...(result.message ? { message: result.message } : {}),
      provenance: {
        method: 'isolated-source-replay',
        station: isStation(unit)?unit.startsWith('Z')?'REST postaja':'Regulacija rasvjete':unit === 'Z5.3' ? 'Simulirana REST usluga za vlagu' : unit.startsWith('I') ? 'TypeORM / SQLite' : 'simulator ulaza i izlaza',
      },
    };
  } catch (e) {
    const limit = ['OUTPUT_LIMIT', 'EXECUTION_LIMIT'].includes((e as any).code);
    return {
      status: limit ? 'execution_limit' : 'technical_error',
      points: null,
      message: limit
        ? 'Izvođenje je doseglo dopušteno vrijeme ili izlaz.'
        : 'Školski provjeravač nije dovršio pokus. Ponovi provjeru spremljene revizije.',
    };
  }
}
