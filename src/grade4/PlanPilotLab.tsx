import { useState } from 'react';
import { download } from '../project/archive';
import { appAsset } from '../platform/assets';
import { InstrumentView } from './context/Scene';
import type { Draft } from './drafts';
import { ResultTable } from './ResultTable';
import type { Frame } from './scenarios';
import {
  assessPilot, isPlanPilot, pilotColumns, pilotCriteria, pilotInitial, pilotInputs, pilotReplay,
  pilotRow, pilotSource, pulseSource, replayCaptured, runPilotProbe, type PlanPilot,
} from './planPilots';

const bitNames = [['wire', 'Priključak I1'], ['image', 'Slika I1'], ['q', 'Naredba Q1'], ['lamp', 'Svjetlo H1']] as const;

function PulsePlot({rows, selected}: {rows: Frame[]; selected: number}) {
  const x = (ms: number) => 144 + ms * 1.65;
  const y = (index: number, bit: number) => 36 + index * 36 - bit * 17;
  return <svg viewBox="0 0 664 178" style={{width: '100%', maxWidth: '51rem'}} role="img"
    aria-label="Vremenska os priključka I1, procesne slike I1, izlaza Q1 i svjetla H1. Iste vrijednosti dostupne su u tablici.">
    {[0, 100, 200, 300].map(ms => <g key={ms}>
      <line x1={x(ms)} x2={x(ms)} y1="8" y2="152" stroke="currentColor" opacity=".3"/>
      <text x={x(ms)} y="171" textAnchor="middle" fill="currentColor" fontSize="13">{ms} ms</text>
    </g>)}
    {bitNames.map(([field, label], i) => <g key={field}>
      <text x="0" y={y(i, 0) - 5} fill="currentColor" fontSize="14">{label}</text>
      <path d={rows.map((f, j) => (j ? 'H' + x(Number(f.input.vrijeme)) + 'V' : 'M' + x(Number(f.input.vrijeme)) + ' ') + y(i, Number(f.output[field]))).join(' ')}
        fill="none" stroke="currentColor" strokeWidth="2"/>
    </g>)}
    <line x1={x(Number(rows[selected].input.vrijeme))} x2={x(Number(rows[selected].input.vrijeme))} y1="8" y2="152"
      stroke="currentColor" strokeWidth="2" strokeDasharray="4 3"/>
  </svg>;
}

function rowName(id: PlanPilot, f: Frame) {
  return id === 'PLC12' ? f.input.vrijeme + ' ms' : f.input.order + ' · ' + f.input.vrijeme + ' ms · ' + f.input.event;
}

function exportCsv(id: PlanPilot, groups: [string, Frame[]][]) {
  const data = [['Pokus', ...pilotColumns(id)], ...groups.flatMap(([label, rows]) =>
    rows.map(row => [label, ...pilotRow(id, row)]))];
  const csv = data.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(';')).join('\r\n');
  download(id + '-trag.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
}

export function PlanPilotLab({d, change, disabled}: {d: Draft; change: (patch: Partial<Draft>) => void; disabled: boolean}) {
  const [view, setView] = useState<'trenutni' | 'A' | 'B' | 'N'>('trenutni');
  const [cursor, setCursor] = useState(0);
  const [resetPrompt, setResetPrompt] = useState(false);
  const [probeStart, setProbeStart] = useState(60);
  const [freeTrace, setFreeTrace] = useState<Frame[]>([]);
  if (!isPlanPilot(d.unit)) return null;
  const id = d.unit;
  const plc = id === 'PLC12';
  const pair = d.experiments || {};
  const capturedA = replayCaptured(id, pair, 'A'), capturedB = replayCaptured(id, pair, 'B');
  const capturedN = d.inputs.probeRan === 'da' ? runPilotProbe(id) : [];
  const haveA = !!capturedA.length, haveB = !!capturedB.length;
  const viewing = view === 'A' ? capturedA : view === 'B' ? capturedB : view === 'N' ? capturedN : freeTrace.length ? freeTrace : d.frames;
  const index = Math.min(cursor, Math.max(0, viewing.length - 1));
  const current = viewing[index];
  const results = assessPilot(id, d.source, pair, d.inputs);
  const options = plc ? ['nijedno', '0', '100', '200'] : ['nijedan', 'samo mrak prvo', 'samo odlazak prvo', 'oba'];
  const mark = (key: string, value: string) => change({inputs: {...d.inputs, [key]: value}});
  const choose = (key: string, title: string, choices: string[], lock = false) => <label>{title}
    <select value={String(d.inputs[key] ?? '')} disabled={lock} onChange={e => mark(key, e.target.value)}>
      <option value="">Odaberi</option>{choices.map(v => <option key={v}>{v}</option>)}
    </select></label>;

  function capture(slot: 'A' | 'B') {
    const inputs = pilotInputs(id);
    const frames = pilotReplay(id, d.source, inputs);
    change({frames, experiments: {...pair, [slot]: {kind: 'koraci', source: d.source, inputs}}});
    setView(slot);
    setCursor(0);
  }

  return <section className="g4-panel lesson-scene plan-pilot">
    <h2 id="g4-kontekst" tabIndex={-1}>{plc ? 'Koji impuls PLC uopće vidi?' : 'Zašto rasvjeta bljesne pri dvjema istodobnim promjenama?'}</h2>
    {plc ? <>
      <p>Na virtualnom panelu kratko se zatvara ulaz START. Zelena lampica H1 potvrđuje da je PLC ulovio događaj.
        PLC je u načinu RUN. Svakih 100 ms čita priključak I1 i sprema njegovu razinu u procesnu sliku.
        Program čita tu sliku i zadržava naredbu Q1 do zasebnog RESET-a. Brojilo u tragu broji rastuće bridove očitane slike.</p>
      <p>Signal traje 40 ms. Njegov početni trenutak pripada impulsu, a završni mu ne pripada.
        Ako se rub i očitanje vremenski podudare, model najprije mijenja ulaz. Na osi provjeri slažu li se
        I1 na priključku i spremljena slika. Q1 upravlja svjetiljkom preko njezina virtualnog strujnog kruga.</p>
    </> : <>
      <p>U učionici je učenik, osvijetljenost je 320 lx, a svjetlo ugašeno. Automatski relej izdaje naredbu za uključenje
        kada je osoba prisutna i osvijetljenost padne ispod 200 lx. Osvijetljenost pada na 100 lx upravo kada učenik izlazi.</p>
      <p>Dvije poruke nose istu vremensku oznaku. U prvoj izvedbi upravljač izračuna izlaz nakon svake poruke.
        U drugoj najprije ažurira sve ulaze s istom oznakom, pa izračuna izlaz jednom. Svaki pokus izvodi
        oba redoslijeda iz početnog stanja. Zapis dviju naredbi s istom oznakom otkriva kratkotrajno međustanje, bez podatka o njegovu stvarnom trajanju.</p>
    </>}
    <ol>
      <li><b>0–10 min.</b> {plc ? 'Prati spoj START → I1 te Q1 → H1. Označi što nastaje na ulazu, što pamti program i koji signal potvrđuje odziv.' : 'Pronađi dva ulazna senzora, pravilo AUTO i relej Q. Zašto je Q na početku jednak nuli?'}</li>
      <li><b>10–25 min.</b> {plc ? 'Nacrtaj očitanja u 0, 100 i 200 ms. Kao vođeni primjer između dvaju očitanja označi trenutak u kojemu se priključak mijenja.' : 'Prođi rukom kroz primjer s jednom porukom o smračenju dok osoba ostaje u učionici. Potom razmotri obje poruke.'} Unesi predviđanje za A.</li>
      <li><b>25–50 min.</b> Zabilježi pokus A. Pomakni pokazivač kroz retke, očitaj izlaz i spremi rad do 45. minute.</li>
      <li><b>50–75 min.</b> {plc ? 'Pomakni početak s 30 na 80 ms. Trajanje ostaje 40 ms.' : 'Promijeni samo pravilo donošenja odluke. Događaji, njihova vremena i oba poretka ostaju jednaki.'} Predvidi ishod i usporedi A i B.</li>
      <li><b>75–90 min.</b> Predvidi i izvedi neovisnu provjeru, označi prvi razlaz i u zaključku ga objasni očitanim vrijednostima. Spremi zapis.</li>
    </ol>

    <fieldset disabled={disabled}>
      <legend id="g4-pokus" tabIndex={-1}>Pobuda i pravilo</legend>
      <div className="g4-fields">
        {choose('predictionA', plc ? 'A · prvo očitanje s I1 = 1 (ms), impuls od 30 do 70 ms' : 'A · koji poredak izdaje kratkotrajnu naredbu uključenja?', options, haveA)}
        <label>{plc ? 'Početak impulsa od 40 ms' : 'Pravilo donošenja odluke'}
          <select value={d.source} disabled={!haveA} onChange={e => {
            change({source: e.target.value, frames: []}); setFreeTrace([]); setView('trenutni'); setCursor(0);
          }}>
            {plc ? [30, 80].map(ms => <option key={ms} value={pulseSource(ms)}>{ms} ms</option>)
              : (['A', 'B'] as const).map(slot => <option key={slot}>{pilotSource(id, slot)}</option>)}
          </select>
        </label>
        {choose('predictionB', plc ? 'B · prvo očitanje s I1 = 1 (ms), impuls od 80 do 120 ms' : 'B · koji poredak izdaje kratkotrajnu naredbu uključenja?', options, !haveA || haveB)}
      </div>
      <div className="g4-actions">
        <button type="button" disabled={!d.inputs.predictionA || d.source !== pilotSource(id, 'A')} onClick={() => capture('A')}>Izvedi i zabilježi A</button>
        <button type="button" disabled={!haveA || !d.inputs.predictionB || d.source !== pilotSource(id, 'B')} onClick={() => capture('B')}>Izvedi i zabilježi B</button>
      </div>
    </fieldset>
    <fieldset disabled={disabled || !haveB}>
      <legend>Neovisna provjera</legend>
      <p>{plc ? 'Vrati model u početno stanje. Impuls traje od 100 do 140 ms, a odvojeni RESET slijedi u 300. ms. Predvidi prvo očitanje jedinice pa provjeri pamti li Q1 događaj do RESET-a.'
        : 'Razmakni događaje na 100 i 200 ms. Ispitaj skupnu obradu za oba poretka. Predvidi u kojem će izlaz ostati uključen tijekom stvarnog vremenskog razmaka.'}</p>
      {choose('predictionN', plc ? 'Neovisni slučaj · prvo očitanje s I1 = 1 (ms)' : 'Neovisni slučaj · koji poredak ima uključen relej između događaja?', options, !!capturedN.length)}
      <button type="button" disabled={!d.inputs.predictionN} onClick={() => {
        mark('probeRan', 'da'); setView('N'); setCursor(0);
      }}>Izvedi neovisni slučaj</button>
    </fieldset>
    {plc && haveB && <fieldset disabled={disabled}>
      <legend>Istraži još jedan položaj impulsa</legend>
      <label>Početak dodatnog impulsa (ms)<select value={probeStart} onChange={e => setProbeStart(Number(e.target.value))}>
        {Array.from({length: 17}, (_, i) => <option key={i}>{i * 10}</option>)}
      </select></label>
      <button type="button" onClick={() => {
        setFreeTrace(pilotReplay(id, pulseSource(probeStart), pilotInputs(id))); setView('trenutni'); setCursor(0);
      }}>Istraži odabrani položaj</button>
    </fieldset>}
    <h3 id="g4-rezultat" tabIndex={-1}>Vremenski trag i očitanje</h3>
    <div className="g4-actions">
      {([['A', capturedA], ['B', capturedB], ['N', capturedN]] as const).map(([label, rows]) =>
        <button type="button" key={label} disabled={!rows.length} aria-pressed={view === label}
          onClick={() => {setView(label); setCursor(0);}}>Trag {label}</button>)}
      <button type="button" disabled={!haveA} onClick={() => exportCsv(id, [['A', capturedA], ['B', capturedB], ['N', capturedN]])}>Preuzmi tragove (CSV)</button>
    </div>
    {current ? <>
      {plc ? <>
        <PulsePlot rows={viewing} selected={index}/>
        <InstrumentView kind="lamp" on={!!current.output.lamp} text={current.output.lamp ? 'H1 svijetli' : 'H1 je ugašena'}
          detail={'Naredba Q1 = ' + current.output.q + ' · procesna slika I1 = ' + current.output.image}/>
      </> : <figure style={{margin: '1rem 0'}}>
        <img style={{display: 'block', width: 'min(100%, 20rem)', height: 'auto', borderRadius: 6}}
          src={appAsset('pokusi/putanje4/prizori/ucionica' +
            (current.output.present ? current.output.q ? '' : '-ugasena' : current.output.q ? '-prazna-upaljena' : '-prazna-ugasena') + '.webp')}
          alt={(current.output.present ? 'Zauzeta' : 'Prazna') + ' učionica · stropno svjetlo ' + (current.output.q ? 'uključeno' : 'ugašeno')}
          width={414} height={414}/>
        <figcaption>{current.output.present ? 'Učenik je u učionici' : 'Učenik je izašao'} · {current.output.lux} lx · relej Q = {current.output.q}</figcaption>
      </figure>}
      <label>Pomiči se kroz trag
        <input type="range" min={0} max={viewing.length - 1} step={1} value={index}
          aria-valuetext={rowName(id, current)} onChange={e => setCursor(Number(e.target.value))}/>
      </label>
      <p aria-live="polite"><b>{rowName(id, current)}</b> · {plc
        ? 'Priključak I1 = ' + current.output.wire + ', slika I1 = ' + current.output.image + ', Q1 = ' + current.output.q + ', H1 = ' + current.output.lamp
        : 'Osvijetljenost ' + current.output.lux + ' lx · prisutnost ' + current.output.present + ' · ' + (current.output.decide ? 'izdana odluka' : 'čeka drugu poruku') + ' · relej Q = ' + current.output.q}</p>
      {haveA && haveB && (view === 'A' || view === 'B') && <p>U istom retku A / B · {plc ? 'slika I1' : 'relej Q'} = {capturedA[index]?.output[plc ? 'image' : 'q']} / {capturedB[index]?.output[plc ? 'image' : 'q']}</p>}
      <details><summary>Svi retci vremenskog traga</summary><ResultTable frames={viewing} columns={pilotColumns(id)} row={f => pilotRow(id, f)} caption={'Trag ' + view}/></details>
    </> : <p>Prvo predvidi ishod i izvedi pokus A.</p>}
    <fieldset disabled={disabled || !haveA}>
      <legend>Dokaz iz traga</legend>
      <div className="g4-fields">
        {(['A', 'B'] as const).map(slot => <label key={slot}>{slot} · {plc ? 'procesna slika I1 u 100. ms' : 'ukupni prijelazi Q, smračenje prije odlaska'}
          <input type="number" min={0} max={plc ? 1 : 2} step={1} value={String(d.inputs['measured' + slot])}
            disabled={slot === 'B' && !haveB} onChange={e => mark('measured' + slot, e.target.value)}/>
        </label>)}
        <label>Prvi redak u kojem se {plc ? 'procesne slike I1' : 'izlazi Q'} u A i B razlikuju
          <select value={String(d.inputs.firstRow)} disabled={!haveB} onChange={e => mark('firstRow', e.target.value)}>
            <option value="">Odaberi redak</option>{capturedA.map((f, i) => <option key={i} value={i}>{rowName(id, f)}</option>)}
          </select>
        </label>
        {choose('reason', plc ? 'Pravilo u trenutku podudaranja' : 'Koje pravilo u B uklanja nepotrebno međustanje?',
          plc ? ['očitanje pa rub', 'rub pa očitanje'] : ['raniji dolazak', 'zajednička odluka', 'obrnut redoslijed'], !haveB)}
      </div>
    </fieldset>
    <details><summary>Samoprovjera · {2 * results.filter(Boolean).length}/10 bodova</summary>
      <ul>{pilotCriteria(id).map((label, i) => <li key={label}>{label} · {results[i] ? 2 : 0}/2</li>)}</ul>
    </details>
    {haveA && !disabled && <details><summary>Novi pokušaj predviđanja</summary>
      <p>Počni iz čistog stanja. Prije toga možeš preuzeti trenutačni zapis.</p>
      {!resetPrompt ? <button type="button" onClick={() => setResetPrompt(true)}>Započni novi pokušaj</button> : <>
        <button type="button" onClick={() => {change({...pilotInitial(id), experiments: {}, frames: [], fieldA: [], fieldB: [], note: ''}); setView('trenutni'); setCursor(0); setFreeTrace([]); setResetPrompt(false);}}>Potvrdi novi pokušaj</button>
        <button type="button" onClick={() => setResetPrompt(false)}>Zadrži pokušaj</button></>}
    </details>}
  </section>;
}
