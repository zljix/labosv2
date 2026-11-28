import { useId, useMemo, useState } from 'react';
import type { Project } from '../project/model';
import { evidenceStatus, readEvidenceRows, seriesSlots, type SeriesExercise } from './submissionEvidence';

function useSeriesRecords(project: Project, exercise?: SeriesExercise) {
  return useMemo(() => exercise ? readEvidenceRows(project, seriesSlots[exercise], exercise) : [], [project, exercise]);
}

export function useSeriesCapture(project: Project, exercise?: SeriesExercise, boot?: string) {
  const records = useSeriesRecords(project, exercise);
  const [choice, choose] = useState<{boot?: string; index: number}>();
  const slots = exercise ? seriesSlots[exercise] : [];
  const current = boot ? records.findIndex(r => r.status === 'saved' && r.boot === boot) : -1;
  const suggested = current >= 0 ? current : records.findIndex(r => r.status === 'missing');
  const index = choice && choice.boot === boot ? choice.index : suggested;
  const record = records[index];
  const replacing = !!record && record.status !== 'missing' && current !== index;
  const target = exercise === 'V4.6' ? (index < 0 ? 'inačicu' : 'inačicu ' + ['A', 'B', 'C'][index]) : 'seriju';
  let message = '';
  if (exercise && index < 0) message = 'Sva su mjesta zauzeta. Za zamjenu odaberi spremljenu snimku.';
  else if (current >= 0 && current !== index)
    message = 'Ovo je pokretanje već spremljeno kao „' + slots[current].label + '”. Za drugi dio vježbe ponovno pokreni pločicu.';
  else if (exercise === 'V2.2' && index > 0 && records[index - 1].status === 'missing')
    message = 'Najprije spremi prethodnu seriju.';
  const action = (replacing ? 'Zamijeni ' : current >= 0 && current === index ? 'Dopuni ' : 'Spremi ') + target;
  return {exercise, slots, records, index, replacing, message, action, select: (i: number) => choose({boot, index:i})};
}

export function SeriesPicker({capture, onChange}: {capture: ReturnType<typeof useSeriesCapture>; onChange: () => void}) {
  const {exercise, slots, index, records, message, replacing, select} = capture;
  const hint = useId();
  return <div className="series-picker">
    <label>
      {exercise === 'V4.6' ? 'Inačica pokusa' : 'Serija za spremanje'}
      <select value={index} aria-describedby={hint} onChange={e => {select(Number(e.target.value)); onChange();}}>
        {index < 0 && <option value={-1}>Odaberi snimku za zamjenu</option>}
        {slots.map(({label}, i) => <option key={label} value={i}>
          {label}{records[i].status === 'missing' ? '' : ' · ' + evidenceStatus(records[i])}
        </option>)}
      </select>
    </label>
    <p id={hint} role="status">{message || (replacing
      ? 'Zamjenom ćeš ovaj pokus i njegov isječak za Word spremiti umjesto snimke „' + slots[index].label + '”.'
      : '')}</p>
  </div>;
}

export function SeriesProgress({project, exercise}: {project: Project; exercise: SeriesExercise}) {
  const records = useSeriesRecords(project, exercise);
  return <ul>{seriesSlots[exercise].map((s,i) =>
    <li key={s.file}>{s.label} · {evidenceStatus(records[i])}</li>
  )}</ul>;
}
