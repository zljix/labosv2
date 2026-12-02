import { useEffect, useRef, useState } from 'react';
import type { Controls } from './panel';
import { pressEvents, tdeKeys, type Press } from './inputs';

export interface TdeFrame {
  messages: string[];
  count: number;
  controls: Controls;
  time: number;
}

export function tdeLines(frame: TdeFrame) {
  if (!frame.controls.power) return [];
  const lines: string[] = [];
  for (const msg of frame.messages) {
    for (const paragraph of msg.split(/\r\n?|\n/)) {
      let chars = Array.from(paragraph);
      while (chars.length > 20) {
        const space = chars.slice(0, 21).lastIndexOf(' ');
        const cut = space > 0 ? space : 20;
        lines.push(chars.slice(0, cut).join(''));
        chars = chars.slice(space > 0 ? cut + 1 : cut);
      }
      if (chars.length || !paragraph.length) lines.push(chars.join(''));
    }
  }
  return Array.from({ length: 6 }, (_, i) => lines[i] ?? '');
}

export function TdeScreen({ frame, miniature = false }: { frame: TdeFrame; miniature?: boolean }) {
  const lines = tdeLines(frame);
  const text = lines.filter(Boolean).join(' · ');
  return (
    <svg className={miniature ? 'plc-tde-mini' : 'plc-tde-lcd'}
      {...(miniature ? { x: 334.5, y: 84.5, width: 108, height: 39 } : {})}
      viewBox="0 0 140 52" preserveAspectRatio="none" role="img"
      aria-label={!frame.controls.power ? 'Tekstni zaslon bez napajanja' : text ? 'Tekstni zaslon · ' + text : 'Prazan tekstni zaslon'}>
      <rect width="140" height="52" rx="1" fill={frame.controls.power ? '#c5dfa6' : '#48514e'} />
      <g fill="#203923" fontFamily="ui-monospace, monospace" fontSize="8.2">
        {lines.map((line, i) => (
          <text key={i} x="4" y={8 + i * 8.2} xmlSpace="preserve"
            textLength={line ? Array.from(line).length * 6.5 : undefined}
            lengthAdjust="spacing">{line}</text>
        ))}
      </g>
    </svg>
  );
}

export function Tde({ frame, press }: { frame: TdeFrame; press: Press }) {
  return (
    <section className="plc-tde" aria-label="LOGO! TDE">
      <div className="plc-tde-device">
        <strong>LOGO! TDE</strong>
        <TdeScreen frame={frame} />
        <div className="plc-tde-keys">
          {tdeKeys.map((k) => (
            <button key={k} className="plc-momentary" aria-pressed={!!frame.controls[k]} {...pressEvents(k, 'tde', press)}>{k}</button>
          ))}
        </div>
      </div>
      {frame.controls.power && <small>{frame.time} ms · brojilo {frame.count}</small>}
    </section>
  );
}

export default function DetachedTde({ token }: { token: string }) {
  const [frame, setFrame] = useState<TdeFrame>(), [lost, setLost] = useState(false);
  const port = useRef<MessagePort | null>(null);
  useEffect(() => {
    const main = window.opener;
    if (!main) { setLost(true); return; }
    let connected = false;
    const release = () => port.current?.postMessage({ type: 'release' });
    const visibility = () => { if (document.hidden) release(); };
    const hello = () => {
      if (main.closed) { setLost(true); return; }
      if (connected) return;
      port.current?.close();
      const channel = new MessageChannel();
      port.current = channel.port1;
      channel.port1.onmessage = ({ data }) => {
        connected = true;
        setFrame(data);
        setLost(false);
      };
      main.postMessage({ type: 'plc-hello', token }, location.protocol === 'file:' ? '*' : location.origin, [channel.port2]);
    };
    hello();
    const timer = window.setInterval(hello, 1500);
    window.addEventListener('pagehide', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', release);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', visibility);
      release();
      port.current?.close();
      port.current = null;
    };
  }, [token]);
  return (
    <main className="plc-detached">
      <h1>Izdvojeni TDE</h1>
      {lost ? <p>Glavna kartica pokusa je zatvorena.</p> : frame ? (
        <Tde frame={frame} press={(key, source, down) => port.current?.postMessage({ type: 'key', key, source, down })} />
      ) : <p>Povezivanje s glavnom karticom…</p>}
    </main>
  );
}
