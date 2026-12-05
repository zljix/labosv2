import {useEffect, useRef, useState} from 'react';
import type {Frame, Inputs} from './scenarios';
import {drawNetworkIllustration} from './networkIllustration';
import './networkContext.css';

type Device = 'sensor' | 'receiver' | 'service';
type Illustration = Parameters<typeof drawNetworkIllustration>[1];

export interface NetworkContextProps {
  id: string;
  frame?: Frame | null;
  inputs?: Inputs;
}

const devices: {id: Device; name: string}[] = [
  {id: 'sensor', name: 'Senzorski čvor'},
  {id: 'receiver', name: 'Prijamna točka'},
  {id: 'service', name: 'Usluga HTTP'},
];

function recordedBlock(frame: Frame | null | undefined): Illustration['block'] {
  if (frame?.output.isporuka !== false) return null;
  const reasons = String(frame.output.razlog ?? '').split(',').map(reason => reason.trim());
  if (reasons.includes('izvan dosega')) return 'radio';
  if (reasons.includes('nema BLE pristupnika')) return 'gateway';
  if (reasons.includes('mreža nedostupna')) return 'network';
  return 'unknown';
}

function diagram(canvas: HTMLCanvasElement, data: Illustration) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
  const height = Math.max(1, Math.round(width * 260 / 800));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(width / 800, 0, 0, height / 260, 0, 0);
  drawNetworkIllustration(context, {...data, compact: canvas.clientWidth < 540});
}

export function NetworkContext({id, frame, inputs}: NetworkContextProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState<Device>('sensor');
  const activeDevice = useRef<Device>('sensor');
  const redraw = useRef<(() => void) | null>(null);
  const current = frame?.input ?? inputs ?? {};
  const field = id === 'Z4.2';
  const tech = String(current.veza ?? 'Wi-Fi');
  const distance = typeof current.metri === 'number' && Number.isFinite(current.metri)
    ? current.metri : 10;
  const gateway = current.pristupnik === true;
  const network = current.mreza === true;
  const output = frame?.output;
  const delivered = typeof output?.isporuka === 'boolean' ? output.isporuka : null;
  const block = recordedBlock(frame);
  const packet = String(output?.paket ?? (frame ? '—' : 'T1 · 24 °C'));
  const time = frame?.input.vrijeme;
  const reason = typeof output?.razlog === 'string' ? output.razlog : '';
  const receiverName = tech === 'BLE' ? 'BLE pristupnik'
    : tech === 'Wi-Fi' ? 'Wi-Fi pristupna točka' : tech === 'NB-IoT' ? 'Bazna postaja NB-IoT' : 'Prijamna točka';
  const outcome = delivered === true ? 'Paket je isporučen' : delivered === false
    ? 'Paket nije isporučen' : frame ? 'Nema odluke o isporuci' : 'Prije slanja';

  useEffect(() => {
    activeDevice.current = selected;
    redraw.current?.();
  }, [selected]);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let animation = 0;
    let progress = 1;
    const paint = () => diagram(target, {
      field, tech, distance, gateway, network, delivered, packet, block, progress, selected: activeDevice.current,
    });
    redraw.current = paint;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (delivered !== null && !reduceMotion && block !== 'unknown') {
      const start = performance.now();
      const tick = (now: number) => {
        progress = Math.min(1, (now - start) / 850);
        paint();
        if (progress < 1) animation = requestAnimationFrame(tick);
      };
      progress = 0;
      animation = requestAnimationFrame(tick);
    }
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(target);
    return () => {
      redraw.current = null;
      observer.disconnect();
      cancelAnimationFrame(animation);
    };
  }, [field, tech, distance, gateway, network, delivered, packet, block, time]);

  const distanceLabel = distance.toLocaleString('hr-HR', {maximumFractionDigits: 4}) + ' m';
  const sensorDetail = frame
    ? 'Poslan je paket ' + packet + '.' + (typeof output?.energija_mJ === 'number'
      ? ' Energija ovog pokušaja iznosi ' + output.energija_mJ + ' mJ.' : '')
    : 'Čvor priprema paket s oznakom T1 i temperaturom 24 °C. Izvedi korak za prvo mjerenje.';
  const gatewayDetail = tech === 'BLE' ? ' Pristupnik je ' + (gateway ? 'uključen.' : 'isključen.') : '';
  const rangeDetail = typeof output?.domet_m === 'number' ? ' Doseg u modelu iznosi ' + output.domet_m + ' m.' : '';
  const receiverDetail = 'Prva prijamna točka je ' + receiverName + '. Udaljenost od čvora iznosi ' + distanceLabel + '.' + gatewayDetail + rangeDetail;
  const serviceDetail = (network ? 'Mreža je dostupna.' : 'Mreža je nedostupna.') +
    (frame && output?.put ? ' Put paketa prema programu je ' + String(output.put) + '.' : '') +
    (frame && reason ? ' Zabilježeni razlog je „' + reason + '”.' : '');
  const canvasDescription = (field ? 'Dva položaja čvora u plasteniku. ' : 'Slanje iz pokusne postaje. ') +
    tech + ', ' + distanceLabel + ' do prijamne točke. ' + outcome + '.';

  return <section className="lab-net-scene" aria-label="Prikaz prijenosa paketa">
    <div className="lab-net-head">
      <h3>{field ? 'Dva položaja u plasteniku' : 'Pokusna postaja u plasteniku'}</h3>
      <span className="lab-net-status" data-status={delivered === null ? 'idle' : delivered ? 'ok' : 'fail'}>{outcome}</span>
    </div>
    <canvas className="lab-net-picture" ref={canvas} width="800" height="260" role="img"
      aria-label={canvasDescription}>{canvasDescription}</canvas>
    <div className="lab-net-readout">
      <span><b>{tech}</b> · {distanceLabel}</span>
      <span>{frame && typeof output?.energija_mJ === 'number' ? <>Energija pokušaja <b>{output.energija_mJ} mJ</b></> : frame ? 'Energija nije zabilježena' : 'Energija se bilježi pri slanju'}</span>
    </div>
    {frame && reason && <p className="lab-net-reason"><strong>Razlog odluke</strong> {reason}.</p>}
    <div className="lab-net-instruments" role="group" aria-label="Istraži uređaje na prikazu">
      {devices.map(device => <button key={device.id} type="button" aria-pressed={selected === device.id}
        onClick={() => setSelected(device.id)}>{device.name}</button>)}
    </div>
    <p className="lab-net-info" aria-live="polite">
      {selected === 'sensor' ? sensorDetail : selected === 'receiver' ? receiverDetail : serviceDetail}
    </p>
  </section>;
}
