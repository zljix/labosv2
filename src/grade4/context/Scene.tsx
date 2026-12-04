import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { appAsset } from '../../platform/assets';
import { benchSpec } from '../../putanje/stationWorksheet';
import { changedPicture, illustrationAlt, scenePlace } from './catalog';

export type SceneTarget = { id: string; host?: HTMLElement | null; station?: string };
export const LessonScene = createContext<SceneTarget | null>(null);

export function Scene({ target, children }: { target: SceneTarget; children: ReactNode }) {
  const place = scenePlace(target.station ?? target.id);
  const alternate = changedPicture(place);
  const bench = target.station && benchSpec(target.station);
  const content = (
    <section className="lesson-scene" aria-labelledby="g4-kontekst">
      <figure className="scene-place">
        <img
          className="scene-base"
          src={appAsset('pokusi/putanje4/prizori/' + place.image + '.webp')}
          alt={illustrationAlt(place)}
          width="414"
          height="414"
        />
        {alternate && (
          <img
            className="scene-alt"
            src={appAsset('pokusi/putanje4/prizori/' + alternate[0] + '.webp')}
            alt={alternate[1]}
            width="414"
            height="414"
          />
        )}
        {place.image === 'ucionica' && (
          <>
            {['prazna-upaljena', 'prazna-ugasena'].map((state, i) => (
              <img
                key={state}
                className={'scene-' + state}
                src={appAsset('pokusi/putanje4/prizori/ucionica-' + state + '.webp')}
                alt={'Prazna učionica, stropna rasvjeta je ' + (i ? 'ugašena.' : 'uključena.')}
                width="414"
                height="414"
              />
            ))}
          </>
        )}
        <figcaption>
          <span className="scene-site-caption">Mjesto primjene</span>
          <span className="scene-state-caption">Stanje u pokusu</span>
        </figcaption>
      </figure>
      <div className="scene-work">
        <h2 id="g4-kontekst" tabIndex={-1}>
          {place.title}
        </h2>
        <p>{place.story}</p>
        {bench && (
          <p className="scene-rehearsal">
            <b>Priprema za rad na postaji.</b> U prizoru isprobavaš model. Na svojoj opremi zasebno izmjeri i
            u zapisnik unesi vlastite rezultate. Mjerna točka: {bench.point} ({bench.unit}).
          </p>
        )}
        {children}
      </div>
    </section>
  );
  return target.host ? createPortal(content, target.host) : content;
}

export function useLessonScene() {
  return useContext(LessonScene);
}
export type Reading = [label: string, value: string];
export function Readings({ items }: { items: Reading[] }) {
  return (
    <dl className="scene-readings">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function History<T>({
  rows,
  children,
  empty = 'Pokreni pokus i prati što se promijenilo u prizoru.',
  label = 'Korak',
}: {
  rows: T[];
  children: (row: T, index: number) => ReactNode;
  empty?: string;
  label?: string;
}) {
  const [picked, pick] = useState<{ rows: T[]; index: number }>();
  if (!rows.length) return <p className="scene-empty">{empty}</p>;
  const index = picked?.rows === rows ? picked.index : rows.length - 1;
  return (
    <div className="scene-history">
      {rows.length > 1 && (
        <div className="scene-replay">
          <button
            type="button"
            aria-label={'Prethodni korak u prizoru'}
            disabled={index === 0}
            onClick={() => pick({ rows, index: index - 1 })}
          >
            ‹
          </button>
          <label>
            {label} {index + 1} od {rows.length}
            <input
              type="range"
              min={1}
              max={rows.length}
              value={index + 1}
              onChange={(e) => pick({ rows, index: Number(e.target.value) - 1 })}
            />
          </label>
          <button
            type="button"
            aria-label={'Sljedeći korak u prizoru'}
            disabled={index === rows.length - 1}
            onClick={() => pick({ rows, index: index + 1 })}
          >
            ›
          </button>
        </div>
      )}
      {children(rows[index], index)}
    </div>
  );
}

export type Instrument = 'lamp' | 'door' | 'level' | 'signal' | 'counter' | 'storage';
export function InstrumentView({
  kind,
  text,
  detail,
  on,
  level,
}: {
  kind: Instrument;
  text: string;
  detail?: string;
  on?: boolean;
  level?: number;
}) {
  return (
    <div className="scene-instrument" data-on={on === undefined ? 'unknown' : String(on)}>
      <span className={'scene-icon scene-icon-' + kind} aria-hidden="true">
        <i />
        <b />
        <em />
      </span>
      <div>
        <strong>{text}</strong>
        {detail && <small>{detail}</small>}
        {typeof level === 'number' && Number.isFinite(level) && (
          <meter aria-label={text} min={0} max={100} value={Math.max(0, Math.min(100, level))} />
        )}
      </div>
    </div>
  );
}
