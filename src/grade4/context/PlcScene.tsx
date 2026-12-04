import { useState, type ReactNode } from 'react';
import type { ExerciseId } from '../../plc/course';
import { referenceProgram, referenceWires } from '../../plc/exercises';
import { compile } from '../../plc/program';
import { scenarios } from '../../plc/check';
import { replay, type Trace } from '../../plc/runtime';
import type { Bits, Controls } from '../../plc/panel';
import { History, InstrumentView, Readings, Scene, type SceneTarget } from './Scene';

const story: Partial<Record<ExerciseId, string>> = {
  PLC01:
    'START je zahtjev za rad. Poveži njegov ulaz s Q1 pa prati može li zelena lampica H1 potvrditi da je njezin strujni krug zatvoren.',
  PLC02:
    'Operater kratko pritisne START i otpusti ga. Pokazuje li H1 da je zahtjev zadržan sve do pritiska na STOP?',
  PLC03:
    'Dva signala stroja dolaze na I1 i I2. Tri lampice pokazuju rezultate triju različitih logičkih uvjeta.',
  PLC04:
    'S1 zadaje zahtjev stroju. Prati kada H1 reagira na početak zahtjeva i koliko H2 nastavlja svijetliti nakon njegova završetka.',
  PLC05:
    'Svaki novi pritisak predstavlja jedan pristigli predmet. Promatraj brojilo dok držiš S1 i nakon što ga otpustiš pa ponovo pritisneš.',
  PLC10:
    'Kutija čeka na kraju trake. Prati kada H1 označava transport, kada senzor izbroji treći predmet i što se dogodi ako se kutija ukloni tijekom punjenja.',
};
export function PlcIndicators({
  id,
  power,
  loads,
  inputs,
  outputs,
  count,
  ms,
}: {
  id: ExerciseId;
  power: boolean;
  loads: Bits;
  inputs: Bits;
  outputs: Bits;
  count: number;
  ms: number;
}) {
  if (!power)
    return <p className="scene-empty">Radna grana je bez napajanja. Uključi S0 za promatranje procesa.</p>;
  return (
    <>
      {id === 'PLC10' && (
        <div className="scene-belt" data-run={!!loads.H1} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )}
      <InstrumentView
        kind={id === 'PLC05' ? 'counter' : 'lamp'}
        on={!!loads.H1}
        text={
          id === 'PLC10'
            ? loads.H1
              ? 'Traka radi · H1 svijetli'
              : 'Traka miruje · H1 ugašena'
            : loads.H1
              ? 'H1 svijetli'
              : 'H1 je ugašena'
        }
        detail={'Vrijeme simulacije · ' + ms + ' ms'}
      />
      <Readings
        items={[
          [
            id === 'PLC03' ? 'Ulazi I1 / I2' : 'Ulaz I1',
            id === 'PLC03' ? `${+!!inputs.I1} / ${+!!inputs.I2}` : String(+!!inputs.I1),
          ],
          ['Programski izlaz Q1', String(+!!outputs.Q1)],
          ...(id === 'PLC05' || id === 'PLC10' ? [['Broj predmeta', String(count)] as [string, string]] : []),
          ...(id === 'PLC03' || id === 'PLC04' || id === 'PLC10'
            ? [['Lampice H2 / H3', `${+!!loads.H2} / ${+!!loads.H3}`] as [string, string]]
            : []),
        ]}
      />
    </>
  );
}
export function PlcPreparation({ target, id }: { target: SceneTarget; id: ExerciseId }) {
  const [pickedExercise, chooseExercise] = useState(id);
  const options = scenarios(pickedExercise);
  const [selected, select] = useState(0);
  const [disconnect, setDisconnect] = useState(false);
  const [trace, setTrace] = useState<Trace[]>([]);
  const [wired, setWired] = useState(0);
  const [executed, setExecuted] = useState(id);
  const [unpowered, setUnpowered] = useState<Set<number>>(new Set());
  function simulate() {
    const wires = referenceWires(pickedExercise).filter((pair) => !disconnect || !pair.includes('H1-'));
    let last: Controls = { power: true };
    const events = options[selected].steps.map((s) => {
      last = { ...last, ...s.set };
      return { controls: last, cycles: s.cycles };
    });
    let cycle = 0;
    const off = new Set<number>();
    for (const event of events)
      for (let n = 0; n < event.cycles; n++) {
        if (!event.controls.power) off.add(cycle);
        cycle++;
      }
    setUnpowered(off);
    setExecuted(pickedExercise);
    setTrace(replay(compile(referenceProgram(pickedExercise), 'LAD'), wires, events).trace);
    setWired(wires.length);
  }
  return (
    <Scene target={target}>
      <p>{story[pickedExercise]}</p>
      {target.station === 'Š-PLC.3' && (
        <label>
          Funkcija oglednog panela
          <select
            value={pickedExercise}
            onChange={(e) => {
              chooseExercise(e.target.value as ExerciseId);
              select(0);
              setTrace([]);
            }}
          >
            <option value="PLC04">Odgoda izlaza</option>
            <option value="PLC05">Brojanje događaja</option>
          </select>
        </label>
      )}
      <div className="scene-choice">
        <label>
          Slijed na oglednom panelu
          <select value={selected} onChange={(e) => select(Number(e.target.value))}>
            {options.map((s, i) => (
              <option value={i} key={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="primary" onClick={simulate}>
          Izvedi slijed na modelu
        </button>
      </div>
      {target.station === 'Š-PLC.1' && (
        <label>
          <input type="checkbox" checked={disconnect} onChange={(e) => setDisconnect(e.target.checked)} /> U
          modelu odspoji povratni vod H1
        </label>
      )}
      <History rows={trace} label="Ciklus">
        {(r, i) => (
          <>
            <PlcIndicators
              id={executed}
              power={!unpowered.has(i)}
              loads={r.loads}
              inputs={r.inputs}
              outputs={r.outputs}
              count={r.count}
              ms={r.ms}
            />
            <p>Broj spojenih vodova u izvedenom modelu: {wired}.</p>
          </>
        )}
      </History>
    </Scene>
  );
}
export function PlcContext({
  id,
  children,
  ...signals
}: Parameters<typeof PlcIndicators>[0] & { children?: ReactNode }) {
  if (!story[id]) return null;
  return (
    <Scene target={{ id }}>
      <p>{story[id]}</p>
      {children}
      <PlcIndicators id={id} {...signals} />
      <a href="#plc-pokus">Otvori sve kontrole panela</a>
    </Scene>
  );
}
