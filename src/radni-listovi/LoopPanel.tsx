import {useEffect, useRef, useState} from 'react';
import {Session} from '../../public/session.mjs';
import {assessLoop, observeLoopOutput, stopAnswers} from '../../public/loop-worksheet.mjs';
import {examples} from '../../public/examples.mjs';
import {runtimeAsset} from '../platform/assets';
import type {Project} from '../project/model';

type Slot = 'A'|'B'|'C';
type Output = ReturnType<ReturnType<typeof observeLoopOutput>['finish']>;
type ActiveRun = {controller:AbortController; session?:Session; timer?:ReturnType<typeof setTimeout>; entered:boolean; firstLine?:string};
type Saved = {signature:string; firstLine?:string; output?:Output; stoppedMs?:number; status:string};
type Runs = Partial<Record<Slot,Saved>>;
const loopLogFile = 'op15-zapis.json';
const restartFile = 'oporavak.py';
const reasonFile = 'op15-tumacenje.txt';
const cStarter = '# Napiši kratki program koji ispisuje završnu poruku.\n';

// Used only to hide stale local observations. The school grader runs the submitted source.
function signature(source:string) {
  let hash = 2166136261;
  for (let i=0;i<source.length;i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return source.length + '/' + (hash >>> 0);
}

function records(p:Project):Runs {
  let data;
  try { data = JSON.parse(p.files[loopLogFile] || '{}'); } catch { return {}; }
  if (!data || typeof data !== 'object') return {};
  const runs:Runs = {};
  for (const slot of ['A','B','C'] as const) {
    const row = data[slot];
    const source = slot === 'A' ? p.files[p.entryFile] : slot === 'B' ? examples.busy.code : p.files[restartFile] ?? cStarter;
    if (row?.signature !== signature(source) || typeof row.status !== 'string') continue;
    if (row.output && (!Array.isArray(row.output.lines) || row.output.lines.length > 4 ||
      !row.output.lines.every((v:any)=>typeof v?.text === 'string' && Number.isFinite(v.ms)))) continue;
    runs[slot] = row;
  }
  return runs;
}
export function loopReport(p:Project) {
  const runs = records(p);
  const reason = p.files[reasonFile] as keyof typeof stopAnswers;
  return ['Dnevnik izvođenja OP-15', ...(['A','B','C'] as const).flatMap(slot => {
    const r = runs[slot];
    if (!r) return [slot + ' · nema zapisa ove inačice'];
    return [slot+' · '+r.status, ...(slot==='B' && typeof r.firstLine==='string' ? [r.firstLine] : []), ...(r.output?.lines ?? []).map(l=>l.ms+' ms · '+l.text),
      ...(typeof r.stoppedMs==='number'?['Povrat upravljanja nakon zahtjeva za prekid: '+r.stoppedMs+' ms']:[])];
  }), 'Tumačenje: '+(stopAnswers[reason] ?? '—')];
}

export function LoopPanel({project:p, save}:{project:Project;save?:(file:string,text:string)=>void}) {
  const [active,setActive] = useState<Slot>(), [entered,setEntered] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef<ActiveRun | null>(null);
  const latest = useRef({p,save});
  latest.current = {p,save};
  useEffect(()=>()=>{const r=pending.current; pending.current=null; clearTimeout(r?.timer); r?.controller.abort(); void r?.session?.stop();},[]);
  const sources = {A:p.files[p.entryFile],B:examples.busy.code,C:p.files[restartFile] ?? cStarter};
  const runs = records(p);
  const checks = assessLoop(runs.A?.output,p.files[reasonFile],runs.C?.output);
  const finish = useRef<(manual:boolean)=>void>(()=>{});
  async function run(slot:Slot) {
    if (pending.current || !save) return;
    const source = sources[slot];
    const work:ActiveRun = {entered:false, controller:new AbortController()};
    pending.current = work;
    setActive(slot); setEntered(false); setError('');
    let output:Output|undefined;
    async function end(status:string, manual=false) {
      if (pending.current !== work) return;
      clearTimeout(work.timer);
      const at = performance.now();
      pending.current = null;
      work.controller.abort();
      await work.session?.stop();
      const elapsed = Math.round((performance.now()-at)*10)/10;
      const current = latest.current;
      if (current.p.id !== p.id) return;
      const next = records(current.p);
      next[slot] = {signature:signature(source), output, status, firstLine:work.firstLine, ...(manual && slot==='B' && work.entered ? {stoppedMs:elapsed}: {})};
      current.save?.(loopLogFile,JSON.stringify(next));
      setActive(undefined); setEntered(false);
    }
    finish.current = manual => {
      const status = !manual ? 'Isteklo vrijeme promatranja' : work.entered ? 'Ručno zaustavljen' : 'Prekinut prije prvog ispisa';
      void end(status,manual);
    };
    work.timer = setTimeout(()=>finish.current(false),15000);
    try {
      const response = await fetch(runtimeAsset('machine.py'),{signal:work.controller.signal});
      if (!response.ok) throw Error('Nije dostupan MicroPython modul.');
      const machine = await response.text();
      if (pending.current !== work) return;
      work.session = new Session(()=>new Worker(runtimeAsset('worker.mjs'),{type:'module'}),machine,source,
        {loopWorksheet:true}, (event:any)=>{
          if (pending.current !== work) return;
          if (event.type==='loopFirstLine') {work.entered=true;work.firstLine=event.text;setEntered(true);}
          if (event.type==='loopResult') output=event.result;
          if (event.type==='done') void end('Završen');
          if (event.type==='error') {setError(event.message);void end('Pogreška programa');}
        });
      clearTimeout(work.timer);
      work.timer = setTimeout(()=>finish.current(false), slot==='B' ? 15000 : 5000);
    } catch (e) { if (pending.current===work) {setError(String(e));void end('Pokretanje nije uspjelo');} }
  }
  return <section><h4>Mjerenje odziva · A, B i C</h4>
    <p>Za A uredi {p.entryFile}. B pokreće izvornu petlju bez čekanja. U C upiši samostalan program za novi interpreter. Svaka tipka pokreće zasebno izvođenje.</p>
    <label>Program C · oporavak.py<textarea rows={3} maxLength={8192} value={sources.C} disabled={!save || !!active}
      onChange={e=>save?.(restartFile,e.target.value)}/></label>
    {(['A','B','C'] as const).map(slot=><button type="button" key={slot} disabled={!save || !!active} onClick={()=>void run(slot)}>Pokreni pokus {slot}</button>)}
    <button type="button" disabled={!active} onClick={()=>finish.current(true)}>Zaustavi pokus</button>
    {active && <p role="status">{active} · {entered?'Program se izvodi.':'Pokretanje…'}</p>}
    {error && <p role="alert">{error}</p>}
    <ul>{loopReport(p).slice(1,-1).map((text,i)=><li key={i}>{text}</li>)}</ul>
    <label>Kako tipka Zaustavi prekida pokus B?<select disabled={!save} value={p.files[reasonFile] ?? ''} onChange={e=>save?.(reasonFile,e.target.value)}>
      <option value="">Odaberi tumačenje</option>{Object.entries(stopAnswers).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
    <ul>{checks.map(c=><li key={c.id}>{c.points}/{c.maxPoints} · {c.description}</li>)}</ul>
    <p>Samoprovjera: {checks.reduce((n,c)=>n+c.points,0)}/10 bodova.</p>
  </section>;
}
