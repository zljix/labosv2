import { probe, divider, appendReading, prototypePart, type Reading } from '../grading/benchEvidence';
export { probe, divider } from '../grading/benchEvidence';
import { useMemo, useState } from 'react';
import { buildNets } from '../circuit/netlist';
import { type Circuit, type Wire } from '../circuit/model';
import type { Project } from '../project/model';
import type { ExerciseId } from './collectionPlans';

type RecordReading = (text: string, reading: Reading) => void;
type Save = (files: Record<string, string>) => void;
const measureFile = 'mjerna-postaja.txt';
function Probes({ circuit, record }: { circuit: Circuit; record: RecordReading }) {
  const graph = useMemo(() => buildNets(circuit), [circuit]);
  const pins = [...graph.map];
  const [a, A] = useState(() => pins.find(([, p]) => p.role === '3v3')?.[0] ?? ''),
    [b, B] = useState(() => pins.find(([, p]) => p.role === 'ground')?.[0] ?? '');
  const [power, P] = useState(true),
    [mode, M] = useState<'V' | 'spoj'>('V');
  const result = probe(circuit, a, b, power, mode);
  return (
    <>
      <p>
        Sonde prate vodiče trenutačnog sklopa. Voltmetar uspoređuje naponske vodove. Provjera kontinuiteta
        spaja istu vodljivu mrežu s isključenim napajanjem.
      </p>
      <div className="urs-filters">
        {(
          [
            [a, A, 'Crvena sonda'],
            [b, B, 'Crna sonda'],
          ] as const
        ).map(([v, set, label]) => (
          <label key={label}>
            {label}
            <select value={v} onChange={(e) => set(e.target.value)}>
              {pins.map(([k, t]) => (
                <option key={k} value={k}>
                  {t.component} · {t.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Veličina
          <select value={mode} onChange={(e) => M(e.target.value as typeof mode)}>
            <option value="V">Istosmjerni napon</option>
            <option value="spoj">Kontinuitet vodiča</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={power} onChange={(e) => P(e.target.checked)} /> Napajanje mjernog
          modela
        </label>
      </div>
      <p>
        <output>{result}</output>
      </p>
      <button
        disabled={mode === 'spoj' && power}
        onClick={() =>
          record([mode, a, b, result].join(' · '), { kind: 'probe', mode, a, b, power, circuit })
        }
      >
        Zabilježi očitanje sondi
      </button>
    </>
  );
}
function Divider({ record, graded }: { record: RecordReading; graded: boolean }) {
  const [expected, predict] = useState('');
  const [measured, showMeasured] = useState(false);
  const prediction = expected.trim() === '' ? null : Number(expected);
  const canMeasure =
    prediction !== null && Number.isInteger(prediction) && prediction >= 0 && prediction <= 4095;
  const [ldr, L] = useState(10000),
    [r, R] = useState(10000),
    v = divider(ldr, r),
    adc = Math.round((4095 * v) / 3.3);
  return (
    <>
      <p>
        Spoj iz radnog lista vodi od 3V3 preko LDR-a do GPIO1, a zatim preko otpornika 10 kΩ na GND. Pri jačem
        osvjetljenju otpor LDR-a pada.
      </p>
      <label>
        Otpor LDR-a · Ω
        <input
          type="range"
          min="1000"
          max="80000"
          step="1000"
          value={ldr}
          onChange={(e) => {
            L(Number(e.target.value));
            predict('');
            showMeasured(false);
          }}
        />
        {ldr} Ω
      </label>
      <label>
        Otpornik prema masi
        <select
          value={r}
          onChange={(e) => {
            R(Number(e.target.value));
            predict('');
            showMeasured(false);
          }}
        >
          {[4700, 10000, 22000].map((x) => (
            <option key={x} value={x}>
              {x} Ω
            </option>
          ))}
        </select>
      </label>
      <p>
        GPIO1 · {v.toFixed(3)} V.{' '}
        {(!graded || measured) && <>Izmjereni idealizirani 12-bitni ADC je {adc} / 4095.</>}
      </p>
      {graded && (
        <label>
          Moje izračunano ADC očitanje (0–4095)
          <input
            type="number"
            min="0"
            max="4095"
            value={expected}
            onChange={(e) => {
              predict(e.target.value);
              showMeasured(false);
            }}
          />
        </label>
      )}
      <button
        disabled={graded && !canMeasure}
        onClick={() => {
          record(
            'LDR ' +
              ldr +
              ' Ω, R ' +
              r +
              ' Ω · ' +
              (graded ? 'predviđanje ' + prediction + ', ' : '') +
              v.toFixed(3) +
              ' V, izmjereni ADC ' +
              adc,
            { kind: 'divider', ldr, fixed: r, expected: prediction },
          );
          showMeasured(true);
        }}
      >
        Zabilježi točku djelitelja
      </button>
    </>
  );
}
function Reference({ servo, record }: { servo: boolean; record: RecordReading }) {
  const [ref, R] = useState(servo ? 90 : 25),
    [reading, V] = useState(servo ? 85 : 24),
    [offset, O] = useState(0);
  const unit = servo ? '°' : '°C',
    corrected = reading + offset;
  return (
    <>
      <p>
        {servo
          ? 'Usporedi zadani kut i neovisno očitanje kutomjera.'
          : 'Usporedi referentni termometar s očitanjem senzora.'}{' '}
        Odaberi korekciju na prvoj točki i ispitaj je na još dvije.
      </p>
      <div className="urs-filters">
        {(
          [
            [ref, R, 'Referentna vrijednost'],
            [reading, V, 'Očitanje'],
            [offset, O, 'Primijenjena korekcija'],
          ] as const
        ).map(([v, set, label]) => (
          <label key={label}>
            {label} ({unit})
            <input type="number" step=".1" value={v} onChange={(e) => set(Number(e.target.value))} />
          </label>
        ))}
      </div>
      <p>
        Korigirano {corrected.toFixed(1)} {unit} · preostalo odstupanje {(corrected - ref).toFixed(1)} {unit}.
      </p>
      <button
        onClick={() =>
          record(
            [ref, reading, offset, corrected.toFixed(1), (corrected - ref).toFixed(1)].join(' / ') +
              ' ' +
              unit,
            { kind: 'reference', ref, reading, offset },
          )
        }
      >
        Zabilježi usporedbu
      </button>
    </>
  );
}
function Prototype({
  exercise,
  project,
  record,
  remove,
}: {
  exercise: string;
  project: Project;
  record: RecordReading;
  remove: (w: Wire) => void;
}) {
  const circuit = project.circuit;
  const hasSensor = prototypePart(exercise) === 'DS18B20';
  const [part, P] = useState(hasSensor ? 'DS18B20' : 'SG90'),
    [reason, R] = useState('');
  if (circuit.kind !== 'editable') return null;
  const sensor = circuit.components.find((c) => c.kind === (hasSensor ? 'ds18b20' : 'sg90'));
  const pin = hasSensor ? 'DQ' : 'SIG';
  const target = circuit.wires.find(
    (w) =>
      (w.from.component === sensor?.id && w.from.pin === pin) ||
      (w.to.component === sensor?.id && w.to.pin === pin),
  );
  const prev = project.files['prototip-vod.json'];
  let wire: Wire | undefined;
  try {
    wire = prev ? JSON.parse(prev) : undefined;
  } catch {}
  const repaired = wire && buildNets(circuit).connected(wire.from, wire.to);
  return (
    <>
      <p>
        {hasSensor
          ? 'Za mjerenje temperature dostupna su dva modela. DS18B20 daje temperaturu na sabirnici 1-Wire (DQ). DHT22 daje temperaturu i relativnu vlažnost zraka na podatkovnom vodu. Za sklop iz vježbe obrazloži odabir prema ulazu i programu.'
          : 'Za zadavanje kuta odaberi položajni servo SG90 ili obični istosmjerni motor. Servo prima impuls za ciljni položaj. Za mjerenje položaja običnog motora potreban je poseban povratni senzor.'}
      </p>
      <label>
        Odabrani dio
        <select value={part} onChange={(e) => P(e.target.value)}>
          {(hasSensor ? ['DS18B20', 'DHT22'] : ['SG90', 'DC motor']).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Razlog odabira
        <input value={reason} onChange={(e) => R(e.target.value)} />
      </label>
      <button
        disabled={!reason.trim()}
        onClick={() => record(part + ' · ' + reason, { kind: 'part', name: part, reason })}
      >
        Zabilježi odabir dijela
      </button>
      <p>
        Pripremi nepotpun spoj, zatim u uređivaču sklopa sam dodaj vodič koji povezuje priključak {pin} s
        ostatkom njegove mreže.
      </p>
      {!wire && target && <button onClick={() => remove(target)}>Pripremi sklop bez vodiča {pin}</button>}
      {wire && (
        <p>
          <output>
            {repaired ? 'Vodljiva veza je obnovljena.' : 'Podatkovni priključak još je prekinut.'}
          </output>{' '}
          <button
            onClick={() =>
              record(pin + ' · ' + (repaired ? 'spojen' : 'prekinut'), { kind: 'wire', circuit })
            }
          >
            Zabilježi stanje prototipa
          </button>
        </p>
      )}
    </>
  );
}
export function MeasurementBench({
  graded,
  exercise,
  project,
  save,
  remove,
}: {
  graded: boolean;
  exercise: ExerciseId;
  project: Project;
  save: Save;
  remove: (w: Wire) => void;
}) {
  if (
    !['V1.2', 'V1.3', 'V1.5', 'V1.7', 'V1.8', 'V3.1', 'V3.2', 'V3.3', 'V3.4', 'V3.5'].includes(exercise) ||
    project.circuit.kind !== 'editable'
  )
    return null;
  const note = project.files[measureFile] ?? '',
    record: RecordReading = (text, reading) =>
      save({
        [measureFile]: (note + '\n' + text).trim().split('\n').slice(-80).join('\n'),
        ...appendReading(project, reading),
      });
  return (
    <details className="collection-measure">
      <summary>Mjerna postaja i zapisnik pokusa</summary>
      {['V1.2', 'V1.3'].includes(exercise) ? (
        <Probes circuit={project.circuit} record={record} />
      ) : exercise === 'V1.5' ? (
        <Divider record={record} graded={graded} />
      ) : ['V1.7', 'V1.8'].includes(exercise) ? (
        <Reference servo={exercise === 'V1.8'} record={record} />
      ) : (
        <Prototype exercise={exercise} project={project} record={record} remove={remove} />
      )}
      {note && <pre>{note}</pre>}
    </details>
  );
}
