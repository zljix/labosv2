import { useRef, useState } from 'react';
import { XPT2046 } from '../../../public/xpt2046.mjs';
import { isStation } from '../../dvosati/guide';
import { StationPanel } from '../../dvosati/StationPanel';
import { exerciseById } from '../../plc/course';
import { independentProject } from '../../putanje/webExample';
import { fresh, type Draft } from '../drafts';
import type { PathId } from '../catalog';
import { iotPracticum } from '../iotPracticum';
import { scenarios } from '../scenarios';
import { compileProgram } from '../web-check';
import ScenarioLab from '../ScenarioLab';
import WebLab from '../WebLab';
import { rehearsalFor } from './catalog';
import { PlcPreparation } from './PlcScene';
import { LessonScene, Readings, Scene, type SceneTarget } from './Scene';

function RawTouch({ target }: { target: SceneTarget }) {
  const [point, setPoint] = useState({ x: 120, y: 160 });
  const [offset, setOffset] = useState(0);
  const calibration = target.id === 'calibration';
  const raw = new XPT2046({ touchDown: true, touchX: point.x, touchY: point.y }).channels();
  const pixelX = Math.max(0, Math.min(239, Math.round(((raw.x - 200 - offset) * 239) / 3700)));
  return (
    <Scene target={target}>
      <p>
        Dodirni tri mjesta ili pomakni klizače. Digitalizator u ovom modelu ima početnu referencu X od 200 do
        3900 ADC kodova i širinu 240 piksela.
      </p>
      <button
        className="scene-digitizer"
        type="button"
        aria-label="Dodirna površina digitalizatora. Tipkovnicom odaberi sredinu ili upotrijebi klizače."
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setPoint(
            e.detail
              ? {
                  x: Math.min(239, Math.max(0, Math.round(((e.clientX - b.left) / b.width) * 239))),
                  y: Math.min(319, Math.max(0, Math.round(((e.clientY - b.top) / b.height) * 319))),
                }
              : { x: 120, y: 160 },
          );
        }}
      >
        <i style={{ left: (point.x / 239) * 100 + '%', top: (point.y / 319) * 100 + '%' }} />
      </button>
      <div className="scene-actions">
        {(['x', 'y'] as const).map((axis) => (
          <label key={axis}>
            Položaj {axis.toUpperCase()} · {point[axis]} px
            <input
              type="range"
              min={0}
              max={axis === 'x' ? 239 : 319}
              value={point[axis]}
              onChange={(e) => setPoint({ ...point, [axis]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      {calibration && (
        <label>
          Pomak obiju X referenci · {offset} ADC kodova
          <input
            type="range"
            min={-150}
            max={150}
            value={offset}
            onChange={(e) => setOffset(Number(e.target.value))}
          />
        </label>
      )}
      <Readings
        items={[
          ['Sirovi X', String(raw.x)],
          ['Sirovi Y', String(raw.y)],
          ...(calibration
            ? ([
                ['X nakon kalibracije', pixelX + ' px'],
                ['Odstupanje od zadanog X', pixelX - point.x + ' px'],
              ] as [string, string][])
            : []),
        ]}
      />
    </Scene>
  );
}
function WorkingModel({ path, target }: { path: PathId; target: SceneTarget }) {
  const web = target.id.startsWith('I');
  const [draft, setDraft] = useState(() => fresh(path, target.id));
  const [ready, setReady] = useState(!web),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pokus nije uspio.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function changePolicy(strict: boolean) {
    setDraft((d) => ({ ...d, source: (strict ? scenarios.U5 : scenarios.U6).source, frames: [] }));
  }
  function change(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }));
  }
  const work = { draft, change, busy, run };
  if (!ready)
    return (
      <Scene target={target}>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              // Use the two known measurements and the finished API on a new, disposable database.
              // The migration rehearsal instead starts with its actual, pending schema change.
              const seeded = await independentProject(
                target.id === 'I4.2' ? 'I4.2' : 'I14.2',
                compileProgram,
              );
              setDraft((d) => ({ ...d, bytes: seeded.bytes, model: seeded.model, api: seeded.api }));
              setReady(true);
            })
          }
        >
          {busy ? 'Priprema ogledne baze…' : 'Otvori oglednu bazu s dvama mjerenjima'}
        </button>
        {error && <p role="alert">{error}</p>}
      </Scene>
    );
  return (
    <LessonScene.Provider value={target}>
      {target.station?.startsWith('Š-U6.') && (
        <label>
          Pravilo ogledne postaje
          <select
            disabled={busy}
            value={draft.source === scenarios.U5.source ? 'strict' : 'initial'}
            onChange={(e) => changePolicy(e.target.value === 'strict')}
          >
            <option value="initial">Početna provjera uloge</option>
            <option value="strict">Provjeri ulogu i povjerenje u vezu</option>
          </select>
        </label>
      )}
      {web ? (
        <WebLab {...work} practicum={iotPracticum[target.id]} />
      ) : isStation(target.id) ? (
        <StationPanel d={draft} change={change} disabled={busy} />
      ) : (
        <ScenarioLab {...work} />
      )}
      {error && <p role="alert">{error}</p>}
    </LessonScene.Provider>
  );
}
export function BenchRehearsal({ path, id }: { path: PathId; id: string }) {
  const reference = rehearsalFor(id);
  if (!reference) return null;
  const target = { id: reference, station: id };
  if (reference === 'raw' || reference === 'calibration') return <RawTouch target={target} />;
  const plc = exerciseById(reference);
  if (plc) return <PlcPreparation target={target} id={plc.id} />;
  return <WorkingModel key={id} path={path} target={target} />;
}
