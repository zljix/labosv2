import {freshness,sampleAge} from './p1Workshop';
import React, { useId } from 'react';
import type { Frame, Inputs } from './scenarios';

type FieldSceneProps = {
  id: string;
  frames: Frame[];
  index: number;
  inputs?: Inputs;
};

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function numberText(value: unknown, suffix = '') {
  return finite(value) ? String(value).replace('.', ',') + suffix : '—';
}

function readSample(frame?: Frame) {
  const value = frame?.output.preglednik;
  if (value && typeof value === 'object' && typeof value.id === 'string' &&
      finite(value.vrijeme) && finite(value.vlaga)) {
    return { id: value.id, time: value.vrijeme, moisture: value.vlaga };
  }
  return null;
}

function LeafPlant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 0 Q1 -12 -3 -30" fill="none" stroke="#396049" strokeWidth="2.8" />
    <path d="M-1 -9 Q-19 -9 -20 -24 Q-7 -26 -1 -9Z" fill="#53894e" />
    <path d="M-1 -14 Q14 -17 15 -31 Q2 -30 -1 -14Z" fill="#2f7352" />
    <path d="M-3 -23 Q-12 -31 -7 -41 Q3 -37 -3 -23Z" fill="#84a75e" />
    <path d="M-2 -10 L-15 -20 M0 -16 L11 -26" fill="none" stroke="#b6ce91" strokeWidth=".8" />
  </g>;
}

function Greenhouse({ moisture, alarm }: { moisture: unknown; alarm: unknown }) {
  const uid = useId().replace(/:/g, '');
  const wet = finite(moisture) ? Math.min(1, Math.max(0, moisture / 100)) : null;
  const soil = wet === null ? '#917158' : `rgb(${Math.round(174 - 79 * wet)},${Math.round(117 - 46 * wet)},${Math.round(78 - 28 * wet)})`;
  return <svg className="fctx-art" viewBox="0 0 480 206" role="img"
    aria-label={'Presjek plastenika sa sondom u tlu i svjetlosnim alarmom na čvoru. ' +
      (alarm === true ? 'Alarm svijetli.' : alarm === false ? 'Alarm je ugašen.' : 'Čeka se očitanje alarma.')}>
    <defs>
      <linearGradient id={uid + 'sky'} x2="0" y2="1">
        <stop stopColor="#d5e8e1"/><stop offset="1" stopColor="#f3f5d9"/>
      </linearGradient>
      <pattern id={uid + 'speck'} width="28" height="13" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="3" r="1.2" fill="#ebcc91" opacity=".7"/>
        <path d="M17 8l3 -1" stroke="#654b37" strokeWidth="1.7" opacity=".7"/>
      </pattern>
    </defs>
    <rect width="480" height="206" fill={'url(#' + uid + 'sky)'}/>
    <circle cx="425" cy="40" r="18" fill="#f3edc6"/>
    <path d="M0 110 Q62 88 122 107T250 102T370 99T480 92V151H0Z" fill="#a9c5ab"/>
    <path d="M0 125Q55 108 122 120T250 116T374 107T480 112V154H0Z" fill="#83ac97"/>
    <path d="M12 146V76Q16 34 107 19L288 26Q353 29 403 71V144Z" fill="#e6f4df" fillOpacity=".53"/>
    <g stroke="#769f92" fill="none" strokeWidth="2.9" strokeLinejoin="round">
      <path d="M13 147V79Q18 35 108 19Q187 28 210 74V146M108 19L289 26Q375 31 406 74V145M13 81L210 74L406 74"/>
      <path d="M58 144V79Q59 45 150 22M103 144V79Q105 46 196 23M256 145V74Q242 42 195 24M302 145V74Q286 41 240 25M348 145V74Q330 39 284 26" opacity=".66"/>
      <path d="M24 145V98H55V145M160 66L334 64" opacity=".65"/>
    </g>
    <path d="M0 154L121 124L480 135V206H0Z" fill="#a6b492"/>
    <path d="M30 157L132 125L371 131L282 166Z" fill="#784c34"/>
    <path d="M30 157L282 166V201L30 184Z" fill={soil}/>
    <path d="M282 166L371 131V164L282 201Z" fill={soil}/>
    <path d="M30 157L282 166V201L30 184Z M282 166L371 131V164L282 201Z" fill={'url(#' + uid + 'speck)'}/>
    <path d="M30 157L282 166L371 131" stroke="#b08c64" strokeWidth="4" fill="none"/>
    <path d="M282 168L282 200" stroke="#654d37" strokeWidth="2"/>
    <g opacity=".82"><LeafPlant x={154} y={132} scale={.65}/><LeafPlant x={208} y={135} scale={.68}/><LeafPlant x={278} y={136} scale={.7}/></g>
    <LeafPlant x={97} y={149} scale={.94}/><LeafPlant x={160} y={151} scale={1.04}/>
    <LeafPlant x={232} y={154} scale={.99}/>
    <path d="M363 152V84" stroke="#526a61" strokeWidth="6"/>
    <rect x="344" y="77" width="38" height="36" rx="4" fill="#254e48" stroke="#e0e8d4" strokeWidth="2"/>
    <rect x="349" y="83" width="19" height="8" rx="1.5" fill="#9dd4b9"/>
    <path d="M351 97h12m-12 5h8" stroke="#9eb1a2" strokeWidth="2"/>
    {alarm === true && <g fill="#f7ad5a" stroke="#e69a36" strokeWidth="2">
      <circle cx="372" cy="72" r="12" opacity=".32" stroke="none"/>
      <path d="M372 56v-4m-12 8l-3 -3m27 3l3 -3"/>
    </g>}
    <path d="M367 79V72a5 5 0 0 1 10 0v7Z" fill={alarm === true ? '#f88b32' : '#9da9a0'} stroke="#485d55" strokeWidth="1.6"/>
    <path d="M365 79H379" stroke="#3a5146" strokeWidth="3"/>
    <path d="M345 101C331 104 351 140 324 143L296 143" stroke="#384c4a" strokeWidth="2.6" fill="none"/>
    <g transform="translate(296 143) rotate(12)">
      <path d="M-5 5v27l2 -3V5m4 0v26l2 -2V5" stroke="#e8e4c4" fill="none" strokeWidth="2.2"/>
      <rect x="-7" y="-8" width="13" height="16" rx="2" fill="#2c5e50" stroke="#d7ddc1" strokeWidth="1.7"/>
    </g>
    <g fontFamily="system-ui,sans-serif" fontSize="12" fontWeight="650">
      <rect x="315" y="27" width="108" height="24" rx="5" fill="#edf6e9" stroke="#86a498"/>
      <text x="369" y="43" fill="#24443b" textAnchor="middle">Lokalni alarm</text>
      <path d="M369 51l2 11" stroke="#59786e" fill="none"/>
      <rect x="323" y="171" width="72" height="23" rx="5" fill="#edf6e9" stroke="#86a498"/>
      <text x="359" y="187" fill="#24443b" textAnchor="middle">Sonda</text>
      <path d="M324 177l-24 -20" stroke="#446653" fill="none"/>
    </g>
  </svg>;
}

function SampleTicket({ frame, before }: { frame?: Frame; before?: boolean }) {
  const sample = readSample(frame);
  return <div className={'fctx-ticket' + (before ? ' fctx-before' : '')}>
    <span>{before ? 'Prije koraka' : 'Nakon koraka'}</span>
    <strong>{sample?.id ?? (frame && frame.output.preglednik !== null ? '—' : 'Prazno')}</strong>
    <small>{sample ? numberText(sample.time, ' ms') + ' · ' + numberText(sample.moisture, ' %') :
      frame && frame.output.preglednik !== null ? 'Nedostaje zapis' : 'Bez uzorka'}</small>
  </div>;
}

export function FieldContextScene({ id, frames, index }: FieldSceneProps) {
  const frame = frames[index];
  const previous = frames[index - 1];
  const recovery = id === 'Z6.4';
  const output = frame?.output;
  const wet = output?.vlagaTla_posto;
  const alarm = output?.lokalniAlarm;
  const delivered = output?.isporuka;
  const link = frame?.input.mreza;
  const sample = readSample(frame);
  const time = frame?.input.vrijeme;
  const age = sampleAge(time,sample?.time);
  const remoteState = !frame ? 'Čeka mjerenje' : !sample ?
    (output?.preglednik === null ? 'Bez uzorka' : 'Nepotpun zapis') :
    age === null ? 'Starost nepoznata' : age < 0 ? 'Provjeri oznaku vremena' :
    freshness(age) === 'zastarjelo' ? 'Zastario uzorak' : 'Svjež uzorak';
  const same = sample && readSample(previous);
  const status = !frame ? 'Pokreni zadani niz ili izvedi jedan korak.' :
    delivered === false ? (sample ? 'Prijenos je izostao. Preglednik zadržava zadnje primljeno mjerenje.' :
      'Prijenos je izostao. Preglednik još čeka prvi uzorak.') :
    delivered === true && sample && sample.time === time && recovery && previous?.input.mreza === false ?
      'Veza se vratila. Preglednik je primio samo mjerenje iz ovoga koraka.' :
    delivered === true ? 'Čvor je predao mjerenje pregledniku.' : 'Program nije vratio odluku o isporuci.';
  return <div className={'fctx' + (recovery ? ' fctx-recovery' : '')} data-lesson={id}>
    <div className="fctx-layout">
      <section className="fctx-node" aria-label="Lokalni čvor u plasteniku">
        <div className="fctx-title"><span>Mjesto mjerenja</span><strong>Čvor u plasteniku</strong></div>
        <Greenhouse moisture={wet} alarm={alarm}/>
        <div className="fctx-readings">
          <div><span>Vlaga tla</span><strong data-field="local-moisture">{numberText(wet, ' %')}</strong>
            <small>ADC {numberText(frame?.input.adc)}</small></div>
          <div><span>Lokalni alarm</span>
            <strong className={'fctx-alarm ' + (alarm === true ? 'fctx-alarm-on' : '')} data-field="local-alarm">
              <i aria-hidden="true"/>{alarm === true ? 'Uključen' : alarm === false ? 'Isključen' : '—'}
            </strong><small>Prag {numberText(frame?.input.prag, ' %')}</small></div>
        </div>
      </section>
      <div className="fctx-wire" data-link={link === true ? 'up' : link === false ? 'down' : 'idle'}>
        <span className="fctx-wire-icon" aria-hidden="true">{link === true ? '→' : link === false ? '×' : '···'}</span>
        <strong>{link === true ? 'Veza radi' : link === false ? 'Prekid veze' : 'Veza'}</strong>
      </div>
      <section className="fctx-terminal" aria-label="Udaljeni prikaz posljednjeg primljenog mjerenja">
        <div className="fctx-title"><span>Mjesto nadzora</span><strong>Udaljeni preglednik</strong></div>
        <div className="fctx-screen"><div className="fctx-browserbar" aria-hidden="true"><i/><i/><i/><b/></div>
          <div className="fctx-display">
            <div className="fctx-screenhead"><span className="fctx-freshness" data-aged={finite(age) && age > 60}>{remoteState}</span></div>
            <div className="fctx-remote-value" data-field="remote-moisture">{numberText(sample?.moisture, ' %')}</div>
            <dl><div><dt>ID uzorka</dt><dd data-field="remote-id">{sample?.id ?? '—'}</dd></div>
              <div><dt>Vrijeme uzorka</dt><dd>{numberText(sample?.time, ' ms')}</dd></div>
              <div><dt>Starost u ovom koraku</dt><dd data-field="remote-age">{numberText(age, ' s')}</dd></div>
            </dl>
          </div>
        </div>
      </section>
    </div>
    {recovery && frame && <div className="fctx-comparison">
      <div className="fctx-compare-title">Zapis u pregledniku</div>
      <SampleTicket frame={previous} before/><span className="fctx-toward" aria-hidden="true">→</span>
      <SampleTicket frame={frame}/>
      <div className="fctx-change">{sample ? same && sample.id === same.id && sample.time === same.time && sample.moisture === same.moisture
        ? 'Zadržan zapis' : 'Primljen novi zapis' : remoteState}</div>
    </div>}
    <p className="fctx-note">{status}</p>
    <details className="fctx-inspect">
      <summary>{recovery ? 'Kako očitati starost prikazanog uzorka?' : 'Kako čvor odlučuje o alarmu?'}</summary>
      {recovery ? <p>{sample && finite(age) && finite(time)
        ? <>Od vremena ovog koraka oduzmi vrijeme uzorka u pregledniku. Ovdje je to <b>{numberText(time, ' ms')} − {numberText(sample.time, ' ms')} = {numberText(age*1000, ' ms')} = {numberText(age, ' s')}</b>. Granica svježine je 60 s uključivo.</>
        : 'Starost možeš izračunati čim preglednik primi uzorak. Do tada preglednik nema vremensku oznaku s kojom bi usporedio vrijeme koraka.'}</p>
        : <p>U početnom programu čvor uspoređuje vlagu s pragom nakon svakog mjerenja. Kad je vlaga strogo manja od praga, uključuje alarm. Pri jednakosti alarm je isključen.
          {finite(wet) && finite(frame?.input.prag) && <> U odabranom koraku čvor bilježi vlagu <b>{numberText(wet, ' %')}</b> uz zadani prag <b>{numberText(frame.input.prag, ' %')}</b>.</>}</p>}
    </details>
  </div>;
}
