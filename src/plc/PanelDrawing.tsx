import { useState } from 'react';
import front from './panel-r4.svg?url';
import { isPushbutton, pressEvents, tdeKeys, type Press } from './inputs';
import { TdeScreen, type TdeFrame } from './Tde';
import {
  jacks,
  jackByTag,
  lamps,
  type Device,
  type Controls,
  type Electrical,
  type Wire,
  wireKey,
} from './panel';

interface PanelControl {
  key: Device | 'power';
  x: number;
  y: number;
  shape: 'cap' | 'switch' | 'key' | 'sensor';
  color?: string;
}
const panelControls: PanelControl[] = [
  { key: 'START', x: 45, y: 216, shape: 'cap', color: '#37a268' },
  { key: 'STOP', x: 105, y: 216, shape: 'cap', color: '#d14a46' },
  { key: 'S1', x: 165, y: 216, shape: 'cap', color: '#6c94c7' },
  { key: 'S2', x: 225, y: 216, shape: 'cap', color: '#6c94c7' },
  { key: 'SW1', x: 285, y: 216, shape: 'switch' },
  { key: 'SW2', x: 345, y: 216, shape: 'switch' },
  { key: 'power', x: 555, y: 101, shape: 'switch' },
  { key: 'LS', x: 114, y: 403, shape: 'sensor' },
  { key: 'B1', x: 249, y: 416, shape: 'sensor' },
  ...tdeKeys.map((key, i) => ({ key, x: 346 + i * 22, y: 142, shape: 'key' as const })),
];

export default function PanelDrawing({
  wires,
  controls,
  running,
  panel,
  frame,
  press,
  enlarge,
  operate,
  change,
  notice,
}: {
  wires: Wire[];
  controls: Controls;
  running: boolean;
  panel: Electrical;
  frame: TdeFrame;
  press: Press;
  enlarge: () => void;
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
          <g role="img" aria-label={!controls.power ? 'PLC zaslon bez napajanja' : running ? 'PLC zaslon · RUN' : 'Prazan PLC zaslon'}>
            <rect x="207" y="89" width="48" height="22" rx="1" fill={controls.power ? '#DCE9BC' : '#48514e'} stroke="#657751" />
            {controls.power && running && <text x="213" y="102" fontFamily="DejaVu Sans, sans-serif" fontSize="5" fill="#233747">RUN</text>}
          </g>
          <TdeScreen frame={frame} miniature />
          <rect className="plc-lcd-open" x="334" y="84" width="109" height="40" rx="1" role="button" tabIndex={0}
            aria-label="Povećaj zaslon LOGO! TDE" onClick={enlarge} onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) enlarge(); }
            }}><title>Povećaj zaslon LOGO! TDE</title></rect>
          {panelControls.map(({ key, x, y, shape, color }) => {
            const on = !!controls[key];
            const label = key === 'power' ? 'S0' : key;
            const events = key !== 'power' && isPushbutton(key) ? pressEvents(key, 'front', press) : {
              onClick: () => operate(key),
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                if (!e.repeat) operate(key);
              },
            };
            return (
              <g key={key} transform={`translate(${x} ${y})`} role="button" tabIndex={0}
                aria-label={'Na panelu · ' + label} aria-pressed={on}
                className={'plc-hardware plc-hw-' + shape} {...events}>
                <title>{label}</title>
                <rect className="plc-hit" x={shape === 'key' ? -10.5 : -18} y={shape === 'key' ? -13 : -16}
                  width={shape === 'key' ? 21 : 36} height={shape === 'key' ? 26 : 32} rx="4" />
                {shape === 'cap' && <g className="plc-cap" aria-hidden="true">
                  <circle r="12" fill="#344853" /><circle className="plc-cap-face" r="9.7" fill={color} />
                  <path d="M-6 -4 Q0 -10 6 -4" fill="none" stroke="#fff" strokeOpacity=".55" />
                </g>}
                {shape === 'switch' && <g aria-hidden="true">
                  <circle r="11" fill={on ? '#186d60' : '#344651'} />
                  <path d={on ? 'M-6 -6 L6 6' : 'M-6 6 L6 -6'} stroke="white" strokeWidth="2.6" strokeLinecap="round" />
                </g>}
                {shape === 'key' && <g className="plc-key-face" aria-hidden="true">
                  <rect x="-8" y="-5" width="16" height="10" rx="1.4" fill={on ? '#225b59' : '#c4d2d3'} stroke="#263f46" />
                  <text textAnchor="middle" y="2.4" fontSize="6.5" fontWeight="bold" fill={on ? 'white' : '#1c3541'}>{key}</text>
                </g>}
                {shape === 'sensor' && <circle aria-hidden="true" r="5" fill={on ? '#e6a526' : '#46545c'} stroke="#213b49" />}
              </g>
            );
          })}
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
