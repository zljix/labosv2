import { useEffect, useRef, useState } from 'react';
import type { Controls, Device } from './panel';
export const tdeKeys = ['F1', 'F2', 'F3', 'F4'] as const;
export interface TdeFrame {
  messages: string[];
  count: number;
  controls: Controls;
  time: number;
}
export function Tde({ frame, press }: { frame: TdeFrame; press: (id: Device) => void }) {
  return (
    <section className="plc-tde" aria-label="LOGO! TDE">
      <div className="plc-tde-display">
        <strong>LOGO! TDE</strong>
        {frame.messages.length ? (
          frame.messages.map((s, i) => <span key={i}>{s}</span>)
        ) : (
          <span>Čeka poruku programa</span>
        )}
        <small>
          {frame.time} ms · brojilo {frame.count}
        </small>
      </div>
      <div className="plc-actions">
        {tdeKeys.map((k) => (
          <button key={k} aria-pressed={!!frame.controls[k]} onClick={() => press(k)}>
            {k}
          </button>
        ))}
      </div>
    </section>
  );
}
export default function DetachedTde({ token }: { token: string }) {
  const [frame, setFrame] = useState<TdeFrame>(),
    [lost, setLost] = useState(false);
  const port = useRef<MessagePort | null>(null);
  useEffect(() => {
    const main = window.opener;
    if (!main) {
      setLost(true);
      return;
    }
    let connected = false;
    const hello = () => {
      if (main.closed) {
        setLost(true);
        return;
      }
      if (connected) return;
      port.current?.close();
      const channel = new MessageChannel();
      port.current = channel.port1;
      channel.port1.onmessage = ({ data }) => {
        connected = true;
        setFrame(data);
        setLost(false);
      };
      main.postMessage({ type: 'plc-hello', token }, location.protocol === 'file:' ? '*' : location.origin, [
        channel.port2,
      ]);
    };
    hello();
    const timer = window.setInterval(hello, 1500);
    return () => {
      clearInterval(timer);
      port.current?.close();
      port.current = null;
    };
  }, [token]);
  return (
    <main className="plc-detached">
      <h1>Izdvojeni TDE</h1>
      {lost ? (
        <p>Glavna kartica pokusa je zatvorena.</p>
      ) : frame ? (
        <Tde frame={frame} press={(key) => port.current?.postMessage(key)} />
      ) : (
        <p>Povezivanje s glavnom karticom…</p>
      )}
    </main>
  );
}
