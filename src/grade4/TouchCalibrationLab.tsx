import { useState } from 'react';
import { ResultTable } from './ResultTable';
import type { Draft } from './drafts';
import type { Frame, Inputs } from './scenarios';
import {
  calibrationInputs, calibrationColumns, calibrationRow, initialMapping, mappingSource,
  readMapping, runCalibration, parsePixelPair,
} from './touchCalibration';

type PixelPair = [number, number];

function TouchPlot({ target, reading, onTouch }: {
  target: Inputs; reading?: Frame; onTouch?: (pair: PixelPair) => void;
}) {
  const x = Number(target.x);
  const y = Number(target.y);
  const at = (px: number, py: number) => ({ left: px / 239 * 100 + '%', top: py / 319 * 100 + '%' });
  const result = reading?.output;
  const caption = 'Cilj ' + target.point + ' (' + x + ', ' + y + ')'
    + (result ? ' · izračunani položaj (' + result.mappedX + ', ' + result.mappedY + ')' : '');
  return <figure className="calibration-figure">
    <div className="calibration-screen">
      <div role="img" aria-label={caption}>
        <span className="calibration-target" style={at(x, y)}>+</span>
        {result && <span className="calibration-reading" style={at(result.mappedX, result.mappedY)}>×</span>}
      </div>
      {onTouch && <button type="button" className="calibration-hit-area" aria-label="Ispitaj mjesto na zaslonu"
        onClick={event => {
          if (event.detail === 0) { onTouch([x, y]); return; }
          const rect = event.currentTarget.getBoundingClientRect();
          const scale = (offset: number, size: number, max: number) =>
            Math.round(max * Math.min(1, Math.max(0, offset / (size - 1))));
          onTouch([scale(event.clientX - rect.left, rect.width, 239), scale(event.clientY - rect.top, rect.height, 319)]);
        }}/>}
    </div>
    <figcaption>{caption} px</figcaption>
  </figure>;
}

export function TouchCalibrationLab({ d, change, disabled }: {
  d: Draft; change: (patch: Partial<Draft>) => void; disabled: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [repairingPrediction, setRepairingPrediction] = useState<string>();
  const points = calibrationInputs(d.path);
  const [probeX, setProbeX] = useState('120');
  const [probeY, setProbeY] = useState('160');
  const [probed, setProbed] = useState<PixelPair>();
  const trialB = d.experiments?.B;
  const probeSource = trialB?.kind === 'koraci' && readMapping(trialB.source) ? trialB.source : undefined;
  const freeReading = probed && probeSource ? runCalibration(d.path, probeSource,
    [{ point: 'D', x: probed[0], y: probed[1], vrijeme: 0 }])[0] : undefined;
  const target = freeReading?.input ?? points[selected];
  const mapping = readMapping(d.source);
  const haveA = Boolean(d.experiments?.A);
  const haveRun = d.frames.length === points.length;
  const preview = freeReading ?? (mapping && (selected < 3 || haveRun)
    ? runCalibration(d.path, d.source, [target])[0] : undefined);
  const typedPoint = parsePixelPair(probeX + ', ' + probeY);
  function probe(pair: PixelPair) {
    setProbed(pair);
    setProbeX(String(pair[0]));
    setProbeY(String(pair[1]));
  }
  const predictionsReady = Boolean(parsePixelPair(d.inputs.prediction1) && parsePixelPair(d.inputs.prediction2));
  function answer(key: string, value: string) {
    change({ inputs: { ...d.inputs, [key]: value } });
  }
  function applySetting(key: 'swap' | 'flipX' | 'flipY', value: boolean) {
    setProbed(undefined);
    if (mapping) change({ source: mappingSource({ ...mapping, [key]: value }), frames: [] });
  }
  function measure() {
    change({ frames: runCalibration(d.path, d.source, points) });
    setProbed(undefined);
    setSelected(3);
  }

  return <section className="g4-panel lesson-scene calibration-lab">
    <h2 id="g4-kontekst" tabIndex={-1}>{d.path === 'iot2' ? 'Kalibracija zaslona plastenika' : 'Kalibracija ploče za rasvjetu'}</h2>
    <p>{d.path === 'iot2'
      ? 'Na zaslonu plastenika dodirneš ventilaciju, a upravljač označi pogrešno mjesto.'
      : 'Na ploči za rasvjetu dodirneš jednu svjetiljku, a upravljač označi pogrešno mjesto.'}
      {' '}Kontroler XPT2046 vraća dva sirova broja. Kalibracijom ih pretvaramo u položaj na zaslonu.
      Ishodište (0, 0) je gore lijevo. Koordinata x raste udesno do 239, a y prema dolje do 319.</p>
    <p>Za izravnu os x sirovi raspon 200–3900 odgovara položajima 0–239 px.
      Sredina raspona, 2050, daje približno 120 px. Obrnemo li smjer osi, početak i kraj zamijene mjesta.
      Os y na isti način preslikava raspon 250–3850 na 0–319 px.</p>
    <ol>
      <li><b>0–15 min.</b> Usporedi cilj + i izračunani položaj × na R1. Promijeni odabir na R2
        (vodoravan pomak), zatim usporedi R1 i R3 (okomit pomak). Utvrdi na kojoj osi smjer ne odgovara dodiru.</li>
      <li><b>15–45 min · Pokus A.</b> Pomoću te tri referentne točke predvidi gdje će upravljač smjestiti dodire
        K1 i K2. Izvedi svih pet dodira s početnim preslikavanjem, zabilježi pokus A i spremi rad.</li>
      <li><b>45–75 min · Pokus B.</b> Promijeni smjer osi koju si izdvojio. Uz isti položaj zaslona
        ponovi svih pet dodira i zabilježi B. Provjeri je li odstupanje po svakoj osi najviše 2 px
        i jesu li R1, R2 i R3 zadržale pravilan raspored.</li>
      <li><b>75–90 min.</b> Očitaj najveću pogrešku na kontrolnim točkama za oba pokusa.
        U zaključku navedi os i dokaz iz svojeg mjerenja. Preuzmi popunjeni Word zapisnik.</li>
    </ol>

    <fieldset disabled={disabled}>
      <legend id="g4-pokus" tabIndex={-1}>Zaslon i preslikavanje koordinata</legend>
      <div className="calibration-bench">
        <TouchPlot target={target} reading={preview} onTouch={probeSource ? probe : undefined}/>
        <div>
          <p>Odaberi točku. Križić + označava mjesto dodira, a × položaj koji izračuna upravljač.
            Kad se podudare, vidiš oba znaka jedan preko drugoga.</p>
          <div className="g4-actions" aria-label="Točke na zaslonu" role="group">
            {points.map((p, index) => <button key={String(p.point)} type="button" aria-pressed={!freeReading && selected === index}
              onClick={() => { setProbed(undefined); setSelected(index); }}>{p.point}</button>)}
          </div>
          <p aria-live="polite">{freeReading ? 'Sonda prikazuje dodatni dodir na spremljenom preslikavanju B.' : preview ? 'Sirovo očitanje (' + preview.output.rawX + ', ' + preview.output.rawY
            + '). Odstupanje (Δx, Δy) = (' + preview.output.dx + ', ' + preview.output.dy + ') px.'
            : 'Za mjerenje na kontrolnim točkama izvedi cijeli niz.'}</p>
          <p>Kontrolne točke služe provjeri. Za početno preslikavanje predvidi izračunani položaj u obliku x, y.</p>
          <div className="g4-fields">
            {points.slice(3).map((p, index) => {
              const key = 'prediction' + (index + 1);
              return <label key={key}>Predviđanje za {p.point} (x, y)
                <small>Cilj ({p.x}, {p.y}) px</small>
                <input aria-label={'Predviđanje za ' + p.point + ' (x, y)'} placeholder="npr. 120, 160"
                  disabled={(haveA || haveRun) && predictionsReady && repairingPrediction !== key}
                  maxLength={24} value={String(d.inputs[key] ?? '')}
                  onFocus={() => { if (!predictionsReady) setRepairingPrediction(key); }}
                  onBlur={() => setRepairingPrediction(undefined)}
                  onChange={event => answer(key, event.target.value)}/>
              </label>;
            })}
          </div>
        </div>
      </div>
      {probeSource && <fieldset>
        <legend>Provjeri drugi dodir</legend>
        <p>Dodirni novo mjesto na zaslonu ili upiši koordinate. Ispitaj kako spremljeno preslikavanje B
          djeluje između referentnih točaka ili na rubu.</p>
        <div className="g4-fields">
          <label>Dodatni x (px)<input type="number" min={0} max={239} step={1} value={probeX}
            onChange={event => setProbeX(event.target.value)}/></label>
          <label>Dodatni y (px)<input type="number" min={0} max={319} step={1} value={probeY}
            onChange={event => setProbeY(event.target.value)}/></label>
          <button type="button" disabled={!typedPoint} onClick={() => typedPoint && probe(typedPoint)}>Ispitaj dodatni dodir</button>
        </div>
        <p role="status" aria-label="Dodatni dodir">{freeReading && 'Cilj (' + freeReading.input.x + ', ' + freeReading.input.y
          + ') px · sirovo očitanje (' + freeReading.output.rawX + ', ' + freeReading.output.rawY
          + ') · izračunani položaj (' + freeReading.output.mappedX + ', ' + freeReading.output.mappedY
          + ') px · odstupanje (' + freeReading.output.dx + ', ' + freeReading.output.dy + ') px.'}</p>
      </fieldset>}
      {!mapping && <p role="alert">Spremljeno preslikavanje nije čitljivo. <button type="button"
        onClick={() => change({ source: initialMapping, frames: [] })}>Vrati početno preslikavanje</button></p>}
      <fieldset disabled={!haveA || !mapping}>
        <legend>Postavke za pokus B</legend>
        <div className="g4-fields">
          <label>Izvor koordinata
            <select value={mapping?.swap ? 'yx' : 'xy'} onChange={e => applySetting('swap', e.target.value === 'yx')}>
              <option value="xy">X → x, Y → y</option><option value="yx">Y → x, X → y</option>
            </select>
          </label>
          {(['x', 'y'] as const).map(axis => {
            const key = axis === 'x' ? 'flipX' : 'flipY';
            return <label key={axis}>Smjer osi {axis}
              <select value={mapping?.[key] ? 'reverse' : 'normal'} onChange={e => applySetting(key, e.target.value === 'reverse')}>
                <option value="normal">Izravan</option><option value="reverse">Obrnut</option>
              </select>
            </label>;
          })}
        </div>
      </fieldset>
      <button type="button" className="primary" disabled={!mapping || !predictionsReady}
        onClick={measure}>Izvedi svih pet dodira</button>
      {!predictionsReady && <small className="calibration-hint">Upiši dva para cijelih koordinata u rasponu zaslona
        (x od 0 do 239, y od 0 do 319).</small>}
    </fieldset>

    <h3 id="g4-rezultat" tabIndex={-1}>Mjerenja i pogreška</h3>
    {haveRun ? <ResultTable frames={d.frames} row={calibrationRow} columns={calibrationColumns}
      caption="Pet dodira uz odabrano preslikavanje"/> : <p>Nakon izvođenja niza ovdje se prikazuju očitanja za pet dodira.</p>}
    <p>Odstupanje je izračunani položaj umanjen za cilj. Na redcima K1 i K2 usporedi apsolutne
      vrijednosti Δx i Δy. Najveći od ta četiri broja najveća je pogreška pokusa.</p>
    <fieldset disabled={disabled} className="g4-fields">
      <legend>Dokaz iz kontrolnih točaka</legend>
      <label>Kontrolna točka s najvećom pogreškom u A
        <select value={String(d.inputs.maxPoint ?? '')} onChange={e => answer('maxPoint', e.target.value)}>
          <option value="">Odaberi</option><option>K1</option><option>K2</option>
        </select>
      </label>
      {(['A', 'B'] as const).map(slot => <label key={slot}>Najveća pogreška u {slot} (px)
        <input type="number" step={1} min={0} max={319} value={String(d.inputs['max' + slot] ?? '')}
          onChange={e => answer('max' + slot, e.target.value)}/>
      </label>)}
    </fieldset>
  </section>;
}
