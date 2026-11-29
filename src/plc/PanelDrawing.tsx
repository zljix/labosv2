import { useState } from 'react';
import front from './panel-r4.svg?url';
import {
  jacks,
  jackByTag,
  lamps,
  inputs,
  outputs,
  type Bits,
  type Device,
  type Controls,
  type Electrical,
  type Wire,
  wireKey,
} from './panel';

export default function PanelDrawing({
  wires,
  controls,
  panel,
  coils,
  messages,
  operate,
  change,
  notice,
}: {
  wires: Wire[];
  controls: Controls;
  panel: Electrical;
  coils: Bits;
  messages: string[];
  operate: (d: Device | 'power') => void;
  change: (w: Wire[]) => void;
  notice: (s: string) => void;
}) {
  const [first, setFirst] = useState(''),
    [a, setA] = useState('L13'),
    [b, setB] = useState('START-A');
  const disabled = controls.power;
  function connect(a: string, b: string) {
    if (disabled) {
      notice('Prije prespajanja postavi S0 na 0.');
      return;
    }
    if (a === b) {
      notice('Odaberi dvije različite priključnice.');
      return;
    }
    const wire: Wire = [a, b];
    if (wires.some((w) => wireKey(w) === wireKey(wire))) {
      notice('Taj je vod već spojen.');
      return;
    }
    if (wires.length >= 150) {
      notice('Dosegnut je najveći broj vodova.');
      return;
    }
    change([...wires, wire]);
    setFirst('');
    notice('Spojeno ' + a + ' → ' + b + '.');
  }
  function pick(tag: string) {
    if (disabled) return;
    if (first === tag) {
      setFirst('');
      return;
    }
    if (first) {
      connect(first, tag);
      return;
    }
    setFirst(tag);
    setA(tag);
  }
  const list = jacks.map((item) => (
    <option value={item.tag} key={item.tag}>
      {item.tag} · {item.terminal}
    </option>
  ));
  return (
    <>
      <div className="plc-panel-scroll">
        <svg viewBox="0 0 700 500" className="plc-panel-svg" aria-label="Prednja ploča P01 s priključnicama">
          <image href={front} width="700" height="500" />
          <g aria-hidden="true" fill="#183c43" fontSize="6.5" fontFamily="monospace">
            <rect x="336" y="86" width="121" height="33" fill="#b7d4bd" />
            <text x="340" y="95">
              {(messages[0] ?? 'PLC P01 · SPREMAN').slice(0, 28)}
            </text>
            <text x="340" y="105">
              I: {inputs.map((k) => Number(!!panel.inputs[k])).join('')}
            </text>
            <text x="340" y="115">
              Q: {outputs.map((k) => Number(!!coils[k])).join('')}
            </text>
          </g>
          {(['START', 'STOP', 'S1', 'S2', 'SW1', 'SW2', 'power', 'F1', 'F2', 'F3', 'F4'] as const).map(
            (d, i) => {
              const x = i < 6 ? 45 + 60 * i : i === 6 ? 555 : 346 + (i - 7) * 22,
                y = i < 6 ? 216 : i === 6 ? 100 : 141;
              return (
                <g
                  key={d}
                  role="button"
                  tabIndex={-1}
                  aria-label={'Na panelu · ' + (d === 'power' ? 'S0' : d)}
                  aria-pressed={!!controls[d]}
                  onClick={() => operate(d)}
                  style={{ cursor: 'pointer' }}
                >
                  <title>{d === 'power' ? 'S0' : d}</title>
                  <circle
                    cx={x}
                    cy={y}
                    r={i > 6 ? 8 : 12}
                    fill="transparent"
                    stroke={controls[d] ? '#069a81' : 'transparent'}
                    strokeWidth="3"
                  />
                </g>
              );
            },
          )}
          {wires.map((w, i) => {
            const [a, b] = w.map((t) => jackByTag.get(t)!);
            const color = w.some((t) => /^L\d+$/.test(t))
              ? '#c04738'
              : w.some((t) => /^M\d+$/.test(t))
                ? '#24598a'
                : '#6f4099';
            const bend = Math.min(35, 14 + Math.abs(a.x - b.x) / 14) + (i % 3) * 3;
            const path = `M ${a.x} ${a.y} C ${a.x} ${a.y - bend},${b.x} ${b.y - bend},${b.x} ${b.y}`;
            return (
              <g key={wireKey(w)} className="panel-wire">
                <title>{w.join(' → ')}</title>
                <path d={path} fill="none" stroke="white" strokeWidth={3.7} />
                <path d={path} fill="none" stroke={color} strokeWidth={2.1} />
              </g>
            );
          })}
          {jacks.map((j) => (
            <g
              key={j.tag}
              role="button"
              aria-label={'Priključnica ' + j.tag + ' · ' + j.terminal}
              tabIndex={-1}
              onClick={() => pick(j.tag)}
              className={'plc-jack' + (disabled ? ' locked' : '')}
            >
              <title>{j.tag + ' · ' + j.terminal}</title>
              <circle
                cx={j.x}
                cy={j.y}
                r={7.2}
                fill="transparent"
                stroke={first === j.tag ? '#007dcd' : 'transparent'}
                strokeWidth={3}
              />
            </g>
          ))}
          {lamps.map((tag, i) => (
            <circle
              key={tag}
              cx={415 + i * 70}
              cy={216}
              r={8}
              fill={panel.loads[tag] ? ['#4bff8a', '#fff15a', '#ff4e49', '#a069e5'][i] : '#384851'}
              opacity={panel.loads[tag] ? 1 : 0.75}
            />
          ))}
        </svg>
      </div>
      <p className="plc-hint">
        {disabled
          ? 'S0 je uključen. Za promjenu vodova isključi radnu granu.'
          : first
            ? 'Prvi kraj je ' + first + '. Odaberi drugi kraj na crtežu.'
            : 'Dodirni dva kraja voda na crtežu ili ih odaberi na popisu.'}
      </p>
      <div className="plc-actions">
        <label>
          Prva priključnica
          <select
            disabled={disabled}
            value={a}
            onChange={(e) => {
              setA(e.target.value);
              setFirst('');
            }}
          >
            {list}
          </select>
        </label>
        <label>
          Druga priključnica
          <select
            disabled={disabled}
            value={b}
            onChange={(e) => {
              setB(e.target.value);
              setFirst('');
            }}
          >
            {list}
          </select>
        </label>
        <button disabled={disabled} onClick={() => connect(a, b)}>
          Spoji vod
        </button>
      </div>
      <details>
        <summary>Spojeni vodovi ({wires.length})</summary>
        {wires.length ? (
          <ol className="plc-wires">
            {wires.map((w, i) => (
              <li key={wireKey(w)}>
                <span>{w.join(' → ')}</span>
                <button
                  disabled={disabled}
                  aria-label={'Ukloni vod ' + w.join(' → ')}
                  onClick={() => {
                    change(wires.filter((_, n) => n !== i));
                    setFirst('');
                  }}
                >
                  Ukloni
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p>Panel je spreman za prvi vod.</p>
        )}
      </details>
    </>
  );
}
