export const packingTrials = ['A','B','RESET'] as const;
export type PackingTrial = typeof packingTrials[number];
const sensorLevels = [0,0,1,0,1,1,1,1,0,1,1];

export interface PackingWorksheet {
  version: 1;
  trial: PackingTrial;
  cycle: number;
  motorConnected: boolean;
  prediction: string;
  conclusion: string;
  runs: Partial<Record<PackingTrial,boolean>>;
}
export function emptyPacking(): PackingWorksheet {
  return {version:1,trial:'A',cycle:0,motorConnected:true,prediction:'',conclusion:'',runs:{}};
}
export function readPacking(data: PackingWorksheet): PackingWorksheet {
  if (!data || data.version !== 1 || !packingTrials.includes(data.trial) ||
    !Number.isInteger(data.cycle) || data.cycle < 0 || data.cycle >= sensorLevels.length ||
    typeof data.motorConnected !== 'boolean' || typeof data.prediction !== 'string' || data.prediction.length > 500 ||
    typeof data.conclusion !== 'string' || data.conclusion.length > 1500 ||
    !data.runs || typeof data.runs !== 'object' || Array.isArray(data.runs) ||
    Object.entries(data.runs).some(([k,v])=>!packingTrials.includes(k as PackingTrial) || typeof v !== 'boolean'))
    throw Error('Nevaljan radni list pakiranja.');
  return {version:1,trial:data.trial,cycle:data.cycle,motorConnected:data.motorConnected,
    prediction:data.prediction,conclusion:data.conclusion,runs:{...data.runs}};
}
// Profile from the packaging worksheet. Sample edges before deriving count permission,
// even when STOP disables the drive. A held B1 therefore cannot become a new edge on START.
export function packingRows(trial: PackingTrial, motorConnected: boolean) {
  let run = false, cv = 0, priorSensor = false, priorStart = false;
  return sensorLevels.map((level, cycle) => {
    const ms = cycle*10, b1 = Boolean(level), start = ms === 10 || ms === 70;
    const stopOK = trial !== 'B' || ms !== 50, reset = trial === 'RESET' && ms === 50;
    const startEdge = start && !priorStart, sensorEdge = b1 && !priorSensor;
    const permit = stopOK && !reset && (run || startEdge) && cv < 3;
    if (reset) cv = 0;
    else if (permit && sensorEdge) cv++;
    run = permit && cv < 3;
    const full = cv === 3, motor = motorConnected && run;
    priorSensor = b1; priorStart = start;
    return {ms, start, stopOK, reset, b1, sensorEdge, cv, run, belt:run, motor, full, lamp:full};
  });
}
export const packingHeaders = ['t (ms)','START','STOP_OK','RESET','B1','B1↑','CV','RUN','Q1 TRAKA','Pogon','Q2 PUNO','Lampa'];
export function packingCells(row: ReturnType<typeof packingRows>[number]) {
  return [row.ms,row.start,row.stopOK,row.reset,row.b1,row.sensorEdge,row.cv,row.run,row.belt,row.motor,row.full,row.lamp].map(v=>String(Number(v)));
}
