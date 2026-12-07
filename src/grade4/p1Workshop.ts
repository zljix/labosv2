export const p1Slots = ['A', 'B', 'N'] as const;
export type P1Slot = typeof p1Slots[number];
export type P1Trial = { count: number; readId?: number };
export type P1Work = Partial<Record<P1Slot, P1Trial>>;

const rawValues = [572, 638, 650, 608];
export const p1Titles = {A: 'A · veza radi', B: 'B · prekid i povratak', N: 'N · prag 35 %'};
export const p1Columns = ['Pokus', 'Vrijeme UTC / ADC', 'Lokalno / alarm', 'Prijenos / Location',
  'ID / vrijeme uzorka UTC / vlaga u pregledniku', 'Starost / svježina'];

export function freshness(ageSeconds: number | null) {
  if (ageSeconds === null) return 'nema uzorka';
  if (ageSeconds < 0) return 'provjeri sat';
  return ageSeconds > 60 ? 'zastarjelo' : 'svježe';
}

export function sampleAge(time: unknown, measuredAt: unknown): number | null {
  return typeof time === 'number' && Number.isFinite(time) &&
    typeof measuredAt === 'number' && Number.isFinite(measuredAt) ? (time - measuredAt) / 1000 : null;
}

type Sample = { id: number; time: string; seconds: number; moisture: number };
export function p1Rows(slot: P1Slot, count: number) {
  let remote: Sample | undefined;
  let nextId = 41;
  return rawValues.slice(0, count).map((raw, index) => {
    const time = '08:0' + index;
    const moisture = (800 - raw) / (800 - 200) * 100;
    const alarm = moisture < (slot === 'N' ? 35 : 30);
    const connected = slot === 'A' || index === 0 || index === 3;
    if (connected) remote = {id: nextId++, time, seconds: index * 60, moisture};
    const age = remote ? index * 60 - remote.seconds : null;
    return {time, raw, moisture, alarm, connected, remote, age};
  });
}

export function p1Cells(slot: P1Slot, row: ReturnType<typeof p1Rows>[number]) {
  const {time,raw,moisture,alarm,connected,remote,age} = row;
  return [slot, time + ' / ' + raw, moisture + ' % / ' + (alarm ? 'uključen' : 'isključen'),
    connected && remote ? 'POST 201 · /mjerenja/' + remote.id : 'Prekid · bez odgovora',
    remote ? remote.id + ' / ' + remote.time + ' / ' + remote.moisture + ' %' : '—',
    age === null ? '—' : age + ' s / ' + freshness(age)];
}

export function p1Get(slot: P1Slot, trial?: P1Trial) {
  if (trial?.readId === undefined) return null;
  const record = p1Rows(slot, trial.count).find(row => row.connected && row.remote?.id === trial.readId)?.remote;
  return record ? 'GET /mjerenja/' + record.id + ' → HTTP 200 · ID ' + record.id +
    ' · P1 · ' + record.time + ' UTC · ' + record.moisture + ' %' : null;
}

export function readP1Work(value: unknown): P1Work {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Neispravan zapis radionice P1.');
  const clean: P1Work = {};
  for (const slot of p1Slots) {
    const trial = (value as P1Work)[slot];
    if (trial === undefined) continue;
    if (!trial || !Number.isInteger(trial.count) || trial.count < 1 || trial.count > rawValues.length)
      throw Error('Neispravan broj mjerenja čvora P1.');
    if (slot !== 'A' && clean[slot === 'B' ? 'A' : 'B']?.count !== rawValues.length)
      throw Error('Nedostaje prethodni niz čvora P1.');
    if (trial.readId !== undefined && !p1Get(slot, trial)) throw Error('Nepoznat ID mjerenja čvora P1.');
    clean[slot] = {count: trial.count, ...(trial.readId === undefined ? {} : {readId: trial.readId})};
  }
  return clean;
}

export function p1WordRows(work?: P1Work): string[][] {
  const rows = p1Slots.flatMap(slot => {
    const trial = work?.[slot];
    if (!trial) return [];
    const trace = p1Rows(slot, trial.count).map(row => p1Cells(slot, row));
    const get = p1Get(slot, trial);
    if (get) trace.push([slot, '', '', get, '', '']);
    return trace;
  });
  return rows.length ? [p1Columns, ...rows] : [];
}
