import {stationKey} from '../src/putanje/stationWorksheet';
import { thirdYear, simulatorYear, parts } from '../src/putanje/plan';

interface Entry {
  key: string;
  targets: string[];
  gradingSupport: Record<string, { profileId: string | null }>;
}
export function schoolYearCoverage(entries: Entry[]) {
  const catalog = new Map(entries.map(e => [e.key, e]));
  const names = { iot: 'Internet stvari 1', us: 'Ugradbeni sustavi 1', iot2: 'Internet stvari 2', us2: 'Ugradbeni sustavi 2' };
  const labels: Record<string,string> = { 'micropython':'ESP32-S3 · MicroPython', 's3-cpp':'ESP32-S3 · Arduino/C++', postaja4:'Simulirana postaja 4. razreda', 'plc-choice':'PLC · izbor LAD/FBD', 'plc-lad':'PLC · LAD', 'plc-fbd':'PLC · FBD' };
  return (['iot','us','iot2','us2'] as const).flatMap(track => {
    const third = track === 'iot' || track === 'us';
    const rows = third ? thirdYear(track).map(r => ({
      order:r[track], r, kind:'simulator', parents:parts(track,r).map(p=>p.track+'/'+p.exercise),
    })) : simulatorYear(track).map(r => ({
      order:r[track], r, kind:r.kind, parents:[...new Set([r.first,r.second])].map(id=>track+'/'+id),
    }));
    return rows.map(({order, r, kind, parents}) => {
      const key = stationKey(kind === 'plc' && !/^PLC1[1-5]$/.test(r.id) ? 'plc-r4' : track,r.id);
      const direct = catalog.get(key), related = parents.filter(k=>catalog.has(k));
      const targets = kind==='postaja'?'Fizička školska postaja':direct?.targets.map(t=>labels[t] ?? t).join(' | ') ||
        (third ? 'ESP32-S3 · MicroPython ili Arduino/C++' : kind === 'postaja' ? 'Školska postaja prema uputi' : labels.postaja4);
      const rubrics = direct?.targets.map(t=>direct.gradingSupport[t]?.profileId).filter(Boolean);
      return [names[track],order,r.id,r.title,r.id+' · '+r.title,kind,targets,'90 min',r.proof,
        kind==='postaja'?'Lokalna inačica s prilozima':'Lokalni rad i zapisnik',
        direct?'Zasebna dodjela':related.length?'Dodjela izvorne teme':'Lokalna predaja',
        direct?.key ?? '',related.join(' | '),[...new Set(rubrics)].join(' | '),
        kind==='postaja'?'Pregled stvarnog mjerenja i priloga':'Pregled obrazloženja i učeničkog zapisnika'];
    });
  });
}
export function yearCoverageCsv(entries: Entry[]) {
  const headers = ['Putanja','Termin','Oznaka','Naslov','Radni list','Mjesto rada','Izvedba','Trajanje','Traženi dokaz','Lokalno','Školska predaja','Oznaka zasebne dodjele','Povezane školske teme','Rubrika dvosata','Nastavnički pregled'];
  return '\uFEFF'+[headers,...schoolYearCoverage(entries)].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n';
}
