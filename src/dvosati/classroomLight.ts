import { lightTiming } from '../grade4/lightTiming';

export const lightStages = ['M', 'R-A', 'R-B', 'N'] as const;
export type LightStage = typeof lightStages[number];
type Mode = 'AUTO' | 'UKLJ' | 'ISKLJ';
type Sample = readonly [presence: 0 | 1, lux: number, mode?: Mode];
const manual: Sample[] = [[0,360],[0,360,'UKLJ'],[1,240],[1,280,'ISKLJ'],[1,280],[0,240]];
const cloud: Sample[] = [[0,340],[1,290],[1,305],[1,295],[1,310],[1,249],[1,280],[1,351],[1,290]];
const transfer: Sample[] = [[0,360],[1,299],[1,298],[1,295],[1,305],[1,350]];
export const samplesFor = (stage: LightStage) => stage === 'M' ? manual : stage === 'N' ? transfer : cloud;
export const lightTraceHeadings = ['t (s)', 'P', 'L (lx)', 'Način', 'Q · jedan prag', 'Q · dva praga'];

export function classroomTrace(samples: readonly Sample[], lower: number) {
  let previous = false;
  return samples.map(([presence, lux, mode = 'AUTO'], second) => {
    const auto = mode === 'AUTO' && presence === 1;
    const single = mode === 'UKLJ' || (auto && lux < 300);
    const dual = mode === 'UKLJ' || (auto && (lux <= lower || (previous && lux < 350)));
    previous = dual;
    return { second, presence, lux, mode, single, dual };
  });
}
export type ClassroomRow = ReturnType<typeof classroomTrace>[number];
export function traceCells(row: ClassroomRow) {
  return [row.second,row.presence,row.lux,row.mode,Number(row.single),Number(row.dual)].map(String);
}

export function classroomMeasures(rows: ClassroomRow[], output: 'single' | 'dual') {
  const entry = rows.findIndex(row => row.presence === 1);
  let on: number | null = null;
  for (let i = entry; i >= 0 && i < rows.length && rows[i].presence === 1; i++) {
    if (rows[i][output]) { on = rows[i].second; break; }
  }
  const elapsed = on === null ? null : on - rows[entry].second;
  const frames = rows.map(row => ({
    input:{vrijeme: row.second * 1000, lux:row.lux, prag:300, prisutan:Boolean(row.presence), nacin:row.mode},
    output:{relej:row[output]},
  }));
  const {events,switches} = lightTiming(frames)!;
  return {entry: entry === -1 ? null : rows[entry].second, on, elapsed, switches, events};
}

type Trial = { predicted: string; ran: boolean };
export interface ClassroomWork {
  version: 1;
  stage: LightStage;
  lower: number;
  trials: Partial<Record<LightStage,Trial>>;
  marked: string;
  conclusion: string;
}
export function emptyClassroomWork(): ClassroomWork {
  return {version:1, stage:'M', lower:250, trials:{}, marked:'', conclusion:''};
}
export function readClassroomWork(raw: unknown): ClassroomWork {
  const data = raw as ClassroomWork;
  const valid = (value: string, n: number) => value === '' || /^[0-9]+$/.test(value) && Number(value) < n;
  if (!data || data.version !== 1 || !lightStages.includes(data.stage) || ![250,275,295].includes(data.lower) ||
      !data.trials || typeof data.trials !== 'object' || Array.isArray(data.trials) ||
      typeof data.conclusion !== 'string' || data.conclusion.length > 2000 ||
      typeof data.marked !== 'string' || (data.marked !== 'isti' && !valid(data.marked, cloud.length))) throw Error('Nevaljan zapis radionice rasvjete.');
  const trials: ClassroomWork['trials'] = {};
  for (const [key, record] of Object.entries(data.trials)) {
    const stage = key as LightStage;
    if (!lightStages.includes(stage) || !record || typeof record.ran !== 'boolean' || typeof record.predicted !== 'string' ||
      !(record.predicted === 'bez' || valid(record.predicted,samplesFor(stage).length)) ||
      (record.ran && !record.predicted)) throw Error('Nevaljano predviđanje u pokusu rasvjete.');
    trials[stage] = {predicted:record.predicted, ran:record.ran};
  }
  if ((trials['R-B']?.ran && !trials['R-A']?.ran) || (trials.N?.ran && !trials['R-B']?.ran))
    throw Error('Nedostaje prethodni pokus rasvjete.');
  return {...emptyClassroomWork(), stage:data.stage, lower:data.lower, trials, marked:data.marked, conclusion:data.conclusion};
}
export const lowerFor = (stage: LightStage, work: ClassroomWork) => stage === 'R-B' || stage === 'N' ? work.lower : 250;
export const resultText = (t: number | null) => t === null ? 'bez odziva' : t + ' s';
export function classroomEvidence(work: ClassroomWork) {
  return lightStages.filter(stage => work.trials[stage]?.ran).map(stage => {
    const lower = lowerFor(stage,work);
    const rows = classroomTrace(samplesFor(stage),lower);
    return {stage,lower,rows, single:classroomMeasures(rows,'single'),dual:classroomMeasures(rows,'dual')};
  });
}
export function firstLightDifference(work: ClassroomWork) {
  if (!work.trials['R-A']?.ran || !work.trials['R-B']?.ran) return null;
  const a = classroomTrace(cloud,250), b = classroomTrace(cloud,work.lower);
  return a.find(row => row.dual !== b[row.second].dual)?.second ?? null;
}
