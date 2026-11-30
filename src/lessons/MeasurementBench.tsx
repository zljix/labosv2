import { useMemo, useState } from 'react';
import { buildNets } from '../circuit/netlist';
import { keyOf, type Circuit, type Wire } from '../circuit/model';
import type { Project } from '../project/model';
import type { ExerciseId } from './collectionPlans';

type Save = (files: Record<string, string>) => void;
const measureFile = 'mjerna-postaja.txt';
export function probe(circuit: Circuit, a: string, b: string, power: boolean, mode: 'V' | 'spoj') {
  const net = buildNets(circuit),
    first = net.byTerminal.get(a),
    second = net.byTerminal.get(b);
  if (!first || !second) return 'Odaberi obje sonde.';
  if (mode === 'spoj')
    return power
      ? 'Isključi napajanje modela.'
      : first === second
        ? 'Kontinuitet · isti vod'
        : 'Različiti vodovi';
  if (!power) return '0,00 V';
  if (first === second) return '0,00 V';
  const voltage = (n: typeof first) => {
    const roles = n.terminals.flatMap((t) =>
      t.role === '3v3' ? [3.3] : t.role === '5v' ? [5] : t.role === 'ground' ? [0] : [],
    );
    return new Set(roles).size === 1 ? roles[0] : undefined;
  };
  const x = voltage(first),
    y = voltage(second);
  return x === undefined || y === undefined
    ? 'Potencijal nije određen naponskim vodom.'
    : (x - y).toFixed(2).replace('.', ',') + ' V';
}
function Probes({ circuit, record }: { circuit: Circuit; record: (s: string) => void }) {
  const graph = useMemo(() => buildNets(circuit), [circuit]);
  const pins = [...graph.map].filter(
    ([, t]) => graph.byTerminal.get(keyOf(t))?.wires.length || ['ground', '3v3', '5v'].includes(t.role),
  );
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
      <button disabled={mode === 'spoj' && power} onClick={() => record([mode, a, b, result].join(' · '))}>
        Zabilježi očitanje sondi
      </button>
    </>
  );
}
export function divider(ldr: number, fixed: number) {
  return (3.3 * fixed) / (ldr + fixed);
}
function Divider({ record }: { record: (s: string) => void }) {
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
          onChange={(e) => L(Number(e.target.value))}
        />
        {ldr} Ω
      </label>
      <label>
        Otpornik prema masi
        <select value={r} onChange={(e) => R(Number(e.target.value))}>
          {[4700, 10000, 22000].map((x) => (
            <option key={x} value={x}>
              {x} Ω
            </option>
          ))}
        </select>
      </label>
      <p>
        GPIO1 · {v.toFixed(3)} V · idealizirani 12-bitni ADC {adc} / 4095.
      </p>
      <button onClick={() => record('LDR ' + ldr + ' Ω, R ' + r + ' Ω → ' + v.toFixed(3) + ' V, ADC ' + adc)}>
        Zabilježi točku djelitelja
      </button>
    </>
  );
}
function Reference({ servo, record }: { servo: boolean; record: (s: string) => void }) {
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
          )
        }
      >
        Zabilježi usporedbu
      </button>
    </>
  );
}
function Prototype({
  project,
  record,
  remove,
}: {
  project: Project;
  record: (s: string) => void;
  remove: (w: Wire) => void;
}) {
  const circuit = project.circuit;
  const hasSensor = circuit.kind === 'editable' && circuit.components.some((c) => c.kind === 'ds18b20');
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
      <button disabled={!reason.trim()} onClick={() => record(part + ' · ' + reason)}>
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
          <button onClick={() => record(pin + ' · ' + (repaired ? 'spojen' : 'prekinut'))}>
            Zabilježi stanje prototipa
          </button>
        </p>
      )}
    </>
  );
}
export function MeasurementBench({
  exercise,
  project,
  save,
  remove,
}: {
  exercise: ExerciseId;
  project: Project;
  save: Save;
  remove: (w: Wire) => void;
}) {
  if (
    !['V1.2', 'V1.3', 'V1.5', 'V1.7', 'V1.8', 'V3.1', 'V3.2', 'V3.3', 'V3.4'].includes(exercise) ||
    project.circuit.kind !== 'editable'
  )
    return null;
  const note = project.files[measureFile] ?? '',
    record = (s: string) =>
      save({ [measureFile]: (note + '\n' + s).trim().split('\n').slice(-80).join('\n') });
  return (
    <details className="collection-measure">
      <summary>Mjerna postaja i zapisnik pokusa</summary>
      {['V1.2', 'V1.3'].includes(exercise) ? (
        <Probes circuit={project.circuit} record={record} />
      ) : exercise === 'V1.5' ? (
        <Divider record={record} />
      ) : ['V1.7', 'V1.8'].includes(exercise) ? (
        <Reference servo={exercise === 'V1.8'} record={record} />
      ) : (
        <Prototype project={project} record={record} remove={remove} />
      )}
      {note && <pre>{note}</pre>}
    </details>
  );
}
