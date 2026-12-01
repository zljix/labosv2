import { firstCriteria } from './firstLesson';
import { lessons } from './guide';
import type { Project } from '../project/model';

export const parent = {
  'C1-01': 'V1.1',
  'IO1-11': 'V2.1',
  'IO1-12': 'V2.1',
  'IO1-13': 'V2.2',
  'IO1-14': 'V2.3',
  'IO1-15': 'V2.3',
  'C4-03': 'V4.2',
  'C4-04': 'V4.2',
  'C4-05': 'V4.3',
  'C4-06': 'V4.3',
  'C4-07': 'V4.3',
} as const;
export type NativeId = keyof typeof parent;
export const nativeIds = Object.keys(parent) as NativeId[];
export const forTrack = (track: string) =>
  nativeIds.filter((k) => track === 'iot' || (track === 'us' && (k.startsWith('C4') || k === 'C1-01')));
export function nativeId(p: Project): NativeId | undefined {
  try {
    const k = JSON.parse(p.files['zbirka.json']);
    if (forTrack(k.track).includes(k.pilotId) && parent[k.pilotId as NativeId] === k.exercise)
      return k.pilotId;
  } catch {}
}
const recipe: Record<NativeId, [string, string, string]> = {
  'C1-01': ['poruka', 'hladno', 'toplo'],
  'IO1-11': ['pocetni.1', 'pocetni.2', 'pocetni.3'],
  'IO1-12': ['izmjena.1', 'izmjena.2', 'izmjena.3'],
  'IO1-13': ['pocetni.2', 'izmjena.1', 'izmjena.3'],
  'IO1-14': ['pocetni.1', 'izmjena.3', 'izmjena.4'],
  'IO1-15': ['pocetni.3', 'izmjena.4', 'izmjena.5'],
  'C4-03': ['S1', 'S2', 'izracun'],
  'C4-04': ['S1', 'test-valjan', 'test-kvar'],
  'C4-05': ['S1', 'S3', 'AB'],
  'C4-06': ['S2', 'S3', 'AB'],
  'C4-07': ['prije', 'promjena-a', 'promjena-b'],
};
const special: Record<string, string> = {
  izracun: 'Izračunaj ispravljenu temperaturu na poznatoj točki.',
  'test-valjan': 'Vlastiti ispitni program potvrđuje početnu, donju, gornju i nevaljanu točku.',
  'test-kvar': 'Isti ispitni program otkriva namjerno neispravnu korekciju.',
  prije: 'Oba početna klijenta upravljaju izlazom pomoću iste biblioteke.',
  'promjena-a':
    'Mjerenje klijenta A potvrđuje povećanje impulsa otvaranja za 20 µs i očuvan zatvoreni položaj.',
  'promjena-b': 'Ista promjena potvrđena je na izlazu klijenta B.',
};
export const prompt: Record<NativeId, string> = {
  'C1-01': 'Kako si po LED-u i servu prepoznao odluku modela?',
  'IO1-11': 'Koliko iznosi manje apsolutno odstupanje u tvojem referentnom paru (°C)?',
  'IO1-12': 'OPEN ima ID 11, CLOSE ID 12. Koji ID treba imati potvrda druge naredbe?',
  'IO1-13':
    'U brojevnik upiši koliko očitanja otkrije tvoju pobudu pri razmaku 2 s, a u nazivnik broj pri razmaku 3 s (npr. 1/0).',
  'IO1-14':
    'Navedi ID-eve koje je prenio MQTT, ali ih pri tvojem razmaku dohvata nije prikazao HTTP. Odvoji ih razmakom. Ako nema takvih ID-eva upiši 0.',
  'IO1-15':
    'Poslužitelj potvrđuje primitak u 1250 ms, a uređaj prijavljuje novo stanje u 1580 ms. Koliko je vremena proteklo (ms)?',
  'C4-03': 'Za sirovo očitanje 23,5 °C i pomak −0,75 °C upiši korigiranu temperaturu (°C).',
  'C4-04':
    'Valjani raspon je od −55 do 125 °C, uključivo. Koliko su od četiri sirova ulaza −56, −55, 125 i 126 °C valjana uz pomak 0?',
  'C4-05':
    'Model je prihvatio OPEN, zatim odbio nevaljanu naredbu. Koji cilj treba ostati aktivan (OPEN/CLOSED)?',
  'C4-06': 'Servo je otvoren 1700 µs svakih 20 ms. Izračunaj radni omjer u postocima.',
  'C4-07': 'Izračunaj novi otvoreni impuls za prijašnjih 1700 µs i zadanu promjenu od 20 µs.',
};
export interface Sheet {
  prediction: string;
  observations: string;
  conclusion: string;
  answer: string;
  start: number;
  duration: number;
  poll: number;
  reference: number;
  sensorA: number;
  sensorB: number;
}
export function readSheet(p: Project): Sheet {
  let v: any;
  try {
    v = JSON.parse(p.files['dvosat-rad.json']);
  } catch {}
  const str = (key: string) => (typeof v?.[key] === 'string' ? v[key].slice(0, 2000) : '');
  const n = (key: string, def: number) =>
    Number.isInteger(v?.[key]) && v[key] >= 1 && v[key] <= 10 ? v[key] : def;
  const measurement = (name: string, def: number) =>
    Number.isFinite(v?.[name]) && Math.abs(v[name]) <= 150 ? v[name] : def;
  return {
    reference: measurement('reference', 25),
    sensorA: measurement('sensorA', 24.4),
    sensorB: measurement('sensorB', 25.2),
    prediction: str('prediction'),
    observations: str('observations'),
    conclusion: str('conclusion'),
    answer: str('answer'),
    start: n('start', 4),
    duration: n('duration', 1),
    poll: n('poll', 3),
  };
}
export function samples(s: Sheet, interval: number) {
  return Array.from({ length: Math.floor(20 / interval) + 1 }, (_, i) => i * interval).filter(
    (t) => t >= s.start && t < s.start + s.duration,
  );
}
export function pollTrace(interval: number) {
  const messages = [
    { t: 1, id: 'M1' },
    { t: 2, id: 'M2' },
    { t: 4, id: 'M3' },
  ];
  return Array.from({ length: Math.ceil(5 / interval) + 1 }, (_, i) => ({
    t: i * interval,
    id: messages.filter((m) => m.t <= i * interval).at(-1)?.id ?? '—',
  }));
}
export function correct(id: NativeId, s: Sheet) {
  const answer = s.answer.toUpperCase().trim().replace(',', '.');
  if (id === 'IO1-13') return answer.replace(/\s/g, '') === samples(s, 2).length + '/' + samples(s, 3).length;
  if (id === 'IO1-14') {
    const seen = new Set(pollTrace(s.poll).map((r) => r.id));
    return (['M1', 'M2', 'M3'].filter((k) => !seen.has(k)).join(' ') || '0') === answer.replace(/\s+/g, ' ');
  }
  if (id === 'C4-05') return answer === 'OPEN';
  if (id === 'C1-01') return false;
  const expected = {
    'IO1-11': Math.min(Math.abs(s.sensorA - s.reference), Math.abs(s.sensorB - s.reference)),
    'IO1-12': 12,
    'IO1-15': 330,
    'C4-03': 22.75,
    'C4-04': 2,
    'C4-06': 8.5,
    'C4-07': 1720,
  }[id];
  return /^[+-]?\d+(\.\d+)?$/.test(answer) && Math.abs(Number(answer) - expected) < 0.00001;
}
export function nativeProfile(
  track: string,
  id: NativeId,
  base: { criteria: { id: string; description: string }[]; contract: { version: number } },
  dependencyCheck=false,
) {
  const keys = [...recipe[id], 'primjena'];
  const criteria = id === 'C1-01' ? firstCriteria : keys.map((k, i) => ({
    id: k,
    description:
      k === 'primjena' ? prompt[id] : (special[k] ?? base.criteria.find((c) => c.id === k)!.description),
    maxPoints: [2, 3, 3, 2][i],
  }));
  if (id === 'C4-03') {
    criteria[2].description =
      'Pri pomaku +2 °C odredi najveće dopušteno sirovo očitanje za gornju granicu 125 °C.';
  }
  const strict=id==='C4-05'&&dependencyCheck;
  if(strict)criteria[2].description='Program B poziva istu učeničku biblioteku. U probnoj kopiji promjena funkcije mijenja izmjereni impuls otvorenog položaja.';
  return {
    id: strict?'29B-'+track+'-C4-05@2':(id === 'C1-01' ? '29A-' : '28E-') + track + '-' + id + '@1',
    taskKey: track + '/' + id,
    kind: 'pilot-native',
    checkerVersion: strict?'29B.2':'28E.2',
    title: id + ' · ' + lessons[id].title,
    targets: ['micropython', 's3-cpp'],
    instructions: lessons[id].task,
    criteria,
    contract: {
      version: base.contract.version,
      parent: track + '/' + parent[id],
      scenario: { source: strict?'second-client-dependency':'pilot-replay' },
      limits: { cpuSecondsPerTrial: 58, outputBytes: 1048576, wallMsPerTrial: 65000 },
    },
  };
}
