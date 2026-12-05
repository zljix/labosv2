import { useEffect, useState } from 'react';
import { FieldContextScene } from './FieldContextScene';
import { NetworkContext } from './NetworkContext';
import { lessonEvidence } from './lessonEvidence';
import type { Draft } from './drafts';
import type { Frame, Inputs } from './scenarios';
import './lessonContext.css';

type Slot = 'trag' | 'A' | 'B';
const empty: Frame[] = [];
export function hasLessonContext(id: string) {
  return ['Z4.1', 'Z4.2', 'Z6.3', 'Z6.4'].includes(id);
}

type Event = { label: string; input: Inputs };
const fieldEvents: Event[] = [
  {label:'Navlaži tlo', input:{adc:1200}},
  {label:'Osuši tlo', input:{adc:2800}},
  {label:'Prekini vezu', input:{mreza:false}},
  {label:'Vrati vezu', input:{mreza:true}},
];
const events: Record<string, Event[]> = {
  'Z4.1': [
    {label:'Približi čvor na 10 m', input:{metri:10}},
    {label:'Udalji čvor na 120 m', input:{metri:120}},
  ],
  'Z4.2': [
    {label:'BLE uz pristupnik', input:{veza:'BLE',metri:10,mreza:true,pristupnik:true}},
    {label:'Odspoji pristupnik', input:{veza:'BLE',metri:10,mreza:true,pristupnik:false}},
  ],
  'Z6.3': fieldEvents,
  'Z6.4': fieldEvents,
};

export function LessonContext({ draft, inputs, start, step, busy }: {
  draft: Draft; inputs: Inputs; start: () => void; step: (input: Inputs) => void; busy: boolean;
}) {
  const [picked, setPicked] = useState<{ slot: Slot; current: Frame[] }>();
  const slot = picked?.current === draft.frames ? picked.slot : 'trag';
  const evidence = lessonEvidence(draft.unit);
  const a = evidence?.read(draft, 'A') ?? empty;
  const b = evidence?.read(draft, 'B') ?? empty;
  const frames = slot === 'A' ? a : slot === 'B' ? b : draft.frames;
  const [cursor, setCursor] = useState<{ rows: Frame[]; index: number }>();
  const index = frames === cursor?.rows ? cursor.index : Math.max(0, frames.length - 1);
  const [playing, setPlaying] = useState<Frame[]>();
  const running = Boolean(playing && playing === frames && index < frames.length - 1);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setCursor({ rows: frames, index: index + 1 }), 1450);
    return () => window.clearTimeout(timer);
  }, [running, frames, index]);

  function select(index: number) {
    setPlaying(undefined);
    setCursor({ rows: frames, index });
  }
  function play() {
    if (running) { setPlaying(undefined); return; }
    if (index >= frames.length - 1) setCursor({ rows: frames, index: 0 });
    setPlaying(frames);
  }

  return <section className="lesson-context" aria-label="Interaktivni prikaz pokusa">
    <div className="lc-sources" role="group" aria-label="Izvor prikaza">
      {(['trag', 'A', 'B'] as const).map(s =>
        <button key={s} type="button" aria-pressed={slot === s}
          disabled={s === 'A' ? !a.length : s === 'B' ? !b.length : false}
          onClick={() => {setPicked({slot:s, current:draft.frames}); setPlaying(undefined);}}>
          {s === 'trag' ? 'Radni trag' : 'Pokus ' + s}
        </button>)}
      {!frames.length && <button className="lc-run-first" type="button" disabled={busy} onClick={start}>Pokreni prvi niz</button>}
    </div>
    {draft.unit.startsWith('Z4') ?
      <NetworkContext id={draft.unit} frame={frames[index]} inputs={inputs}/> :
      <FieldContextScene id={draft.unit} frames={frames} index={index} inputs={inputs}/>}
    {frames.length > 0 ? <div className="lc-timeline">
      <div className="lc-time"><strong>Redak {index + 1} od {frames.length}</strong><span>{String(frames[index].input.vrijeme)} ms</span></div>
      <label className="lc-slider">Odaberi redak traga
        <input aria-label="Odaberi redak traga" type="range" min="1" max={frames.length} value={index+1}
          disabled={frames.length < 2} onChange={e => select(Number(e.target.value)-1)}/></label>
      <div className="lc-players">
        <button type="button" aria-label="Prethodni redak" disabled={index === 0} onClick={() => select(index - 1)}>‹</button>
        <button type="button" disabled={frames.length < 2} onClick={play}>{running ? 'Pauza' : 'Reproduciraj trag'}</button>
        <button type="button" aria-label="Sljedeći redak" disabled={index >= frames.length - 1} onClick={() => select(index + 1)}>›</button>
      </div>
    </div> : null}
    <div className="lc-manual" role="group" aria-label="Ručni događaji">
      <strong>Izvedi događaj</strong>
      <span>{draft.unit === 'Z4.2' ? 'Pojedinačni pokušaj s BLE-om na 10 m i dostupnom mrežom.' : 'Svaki odabir dodaje jedan korak u radni trag.'}</span>
      <div>{events[draft.unit].map(event =>
        <button key={event.label} type="button" disabled={busy} onClick={() => step(event.input)}>{event.label}</button>)}</div>
    </div>
  </section>;
}
