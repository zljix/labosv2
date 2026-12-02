import type { Draft, RequestData, WebResponse } from './drafts';
import type { Frame, Inputs } from './scenarios';

export interface WebObservation { action: 'orm'|'inspect'|'migrate'|'request'; detail:string; run?:number }
export const observationLabel = {orm:'Pokus ORM-a', inspect:'Pregled baze', migrate:'Primjena migracije', request:'HTTP zahtjev'};
export type Experiment =
  | { kind: 'koraci'; source: string; inputs: Inputs[] }
  | { kind: 'web'; model: string; api: string; orm: string; request: RequestData; response?: WebResponse; observation?:WebObservation };
export type Experiments = Partial<Record<'A' | 'B', Experiment>>;
export function matchesStepInputs(frames: Frame[], inputs: Frame['input'][]) {
  return frames.length === inputs.length && frames.every(({input}, i) =>
    Object.keys(input).length === Object.keys(inputs[i]).length &&
    Object.entries(input).every(([key, value]) => inputs[i][key] === value));
}

export function capture(d: Draft, response?: WebResponse): Experiment {
  if (d.unit.startsWith('I'))
    return { kind: 'web', model: d.model, api: d.api, orm: d.orm, request: { ...d.request }, ...(response && {response}) };
  if (!d.frames.length) throw Error('Prvo izvedi barem jedan korak ili pokreni niz ulaza.');
  return { kind: 'koraci', source: d.source, inputs: d.frames.map((f) => ({ ...f.input })) };
}
export function readExperiments(raw: unknown, web: boolean): Experiments {
  if (raw === undefined) return {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Neispravan par pokusa.');
  const result: Experiments = {};
  const code = (v: unknown) => typeof v === 'string' && v.length <= 150000;
  for (const [key, e] of Object.entries(raw)) {
    if ((key !== 'A' && key !== 'B') || !e || typeof e !== 'object') throw Error('Nepoznata oznaka pokusa.');
    if (
      web &&
      e.kind === 'web' &&
      code(e.model) &&
      code(e.api) &&
      code(e.orm) &&
      e.request &&
      ['GET', 'POST', 'PUT', 'DELETE'].includes(e.request.metoda) &&
      typeof e.request.putanja === 'string' &&
      e.request.putanja.length <= 2048 &&
      typeof e.request.tekst === 'string' &&
      e.request.tekst.length <= 16000
    ) {
      if (e.observation !== undefined && (!e.observation || typeof e.observation.action!=='string' || !Object.hasOwn(observationLabel,e.observation.action) ||
        typeof e.observation.detail!=='string' || e.observation.detail.length>16000 || (e.observation.run!==undefined && (!Number.isSafeInteger(e.observation.run) || e.observation.run<1)))) throw Error('Neispravan zapis rezultata pokusa.');
      if (e.response !== undefined && (!e.response || !Number.isInteger(e.response.status) ||
        e.response.status < 100 || e.response.status > 599)) throw Error('Neispravan HTTP odgovor pokusa.');
      result[key] = {
        ...(e.observation && {observation:{action:e.observation.action,detail:e.observation.detail,...(e.observation.run!==undefined && {run:e.observation.run})}}),
        ...(e.response && {response: {status: e.response.status, tijelo: e.response.tijelo}}),
        kind: 'web',
        model: e.model,
        api: e.api,
        orm: e.orm,
        request: { metoda: e.request.metoda, putanja: e.request.putanja, tekst: e.request.tekst },
      };
    } else if (
      !web &&
      e.kind === 'koraci' &&
      code(e.source) &&
      Array.isArray(e.inputs) &&
      e.inputs.length > 0 &&
      e.inputs.length <= 200 &&
      e.inputs.every(
        (i: unknown) =>
          i &&
          typeof i === 'object' &&
          !Array.isArray(i) &&
          Object.keys(i).length <= 20 &&
          Object.entries(i).every(
            ([k, v]) =>
              k.length <= 64 &&
              (typeof v === 'boolean' ||
                (typeof v === 'number' && Number.isFinite(v)) ||
                (typeof v === 'string' && v.length <= 256) ||
                v === null),
          ),
      )
    ) {
      result[key] = { kind: 'koraci', source: e.source, inputs: e.inputs };
    } else throw Error('Oštećen izvor ili ulazi spremljenog pokusa.');
  }
  return result;
}

export function webReplayHint(id: string) {
  const number = Number(id.slice(1));
  if (number <= 3)
    return 'Za svaki pokus poslužitelj pripremi uređaje P1 i P2 bez mjerenja i pokrene tvoj pokus ORM-a. Između A i B promijeni pokus ili model.';
  if (number === 4)
    return 'U oba pokusa poslužitelj upiše isto mjerenje u početnu bazu i primijeni tvoju migraciju. Zabilježi A prije promjene modela pa B sa stupcem lokacija.';
  if (number === 5)
    return 'Oba pokusa počinju s dvama mjerenjima na uređajima P1 i P2. Poslužitelj pokreće tvoj pokus ORM-a i uspoređuje trajne promjene.';
  return 'Za svaki pokus poslužitelj pripremi istu bazu s dvama mjerenjima, zatim ponovno pošalje zahtjev prikazan u HTTP klijentu tvojem API-ju. Između A i B promijeni zahtjev ili program.';
}
