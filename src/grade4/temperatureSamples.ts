import {matchesStepInputs} from './experiments';
import type { Draft } from './drafts';
import type { Frame, Scenario } from './scenarios';

export const isTemperatureGraphLesson = (id: string) => id === 'Z2.1' || id === 'Z2.3';
export const isTemperatureLesson = (id: string) => isTemperatureGraphLesson(id) || id === 'Z2.2';

export const temperatureSamples: Scenario = {
  controls: [{key: 'temperatura', label: 'Temperatura · °C (prazno polje za izostalo očitanje)', initial: 22, step: 0.1}],
  samples: [22, null, 0, 120, 82, 24].map(temperatura => ({ temperatura })),
  source: `// Senzor u ovom modelu mjeri od −40 do 85 °C, uključujući obje granice.
function korak(u, s) {
  const t = u.temperatura;
  const valjano = Number.isFinite(t) && t >= -40 && t <= 85;
  const razlog = t === null ? "nema očitanja" : valjano ? "u rasponu" : "izvan raspona";
  return { temperatura: t, valjano, razlog };
}`,
  probes: [
    ['Izostalo očitanje ostavlja prekid', 1, 'valjano', false],
    ['Nula je izmjerena temperatura', 2, 'valjano', true],
    ['120 °C je izvan raspona senzora', 3, 'razlog', 'izvan raspona'],
    ['82 °C je unutar raspona senzora', 4, 'valjano', true],
  ],
};

// In 30C only A had a separate trace. Recover B when the working trace is still its recording.
export function recoverTemperatureB(d: Draft): Draft {
  const b = d.experiments?.B;
  if (d.unit !== 'Z2.2' || d.temperatureB?.length || b?.kind !== 'koraci' || b.source !== d.source ||
      !matchesStepInputs(d.frames, b.inputs)) return d;
  return {...d, temperatureB: d.frames};
}

export function recordedTemperature(d: Draft, slot: 'A' | 'B') {
  const trial = d.experiments?.[slot];
  const frames = slot === 'B' ? d.temperatureB ?? [] : d.unit === 'Z2.2' ? d.baseline : d.temperatureA ?? [];
  return trial?.kind === 'koraci' && matchesStepInputs(frames, trial.inputs) ? frames : [];
}

export function peakDescription(frames: Frame[]) {
  const peak = frames.at(-1)?.output;
  return Number.isFinite(peak?.maksimum) && Number.isFinite(peak?.vrijemeMaksimuma)
    ? 'Maksimum prema programu: ' + peak!.maksimum + ' °C pri ' + peak!.vrijemeMaksimuma + ' ms.'
    : 'Program još nije dao maksimum s vremenom.';
}

export function compareThresholds(d: Draft) {
  const a = recordedTemperature(d, 'A'), b = recordedTemperature(d, 'B');
  if (!a.length || !b.length) return '';
  if (!matchesStepInputs(a, b.map(f => f.input)))
    return 'Za usporedbu granica ponovi pokus A s istim očitanjima u istim trenucima.';
  if ([...a,...b].some(f => typeof f.output.valjano !== 'boolean'))
    return 'Za usporedbu program treba vratiti logičku odluku valjano za svaki uzorak.';
  const changes = a.flatMap((f,i) => f.output.valjano === b[i].output.valjano ? [] :
    [f.input.vrijeme+' ms ('+f.input.temperatura+' °C)']);
  return changes.length ? 'Promijenjena odluka: '+changes.join(', ')+'.' : 'Oba pokusa daju jednake odluke za sva očitanja.';
}

export function temperatureRow(f: Frame, showPeak = false) {
  const value = f.input.temperatura;
  return [String(f.input.vrijeme), value === null ? 'Nema očitanja' : String(value),
    f.output.valjano === true ? 'Prihvaćen' : f.output.valjano === false ? 'Odbačen' : 'Nema odluke',
    showPeak ? String(f.output.maksimum ?? '—') : String(f.output.razlog ?? '—')];
}

export function temperaturePlot(frames: Frame[]) {
  const valid = (f: Frame) => f.output.valjano === true && Number.isFinite(f.output.temperatura);
  const times = frames.map(f => Number(f.input.vrijeme));
  const values = frames.filter(valid).map(f => Number(f.output.temperatura));
  const minT = Math.min(...times), maxT = Math.max(...times);
  const lo = Math.floor((values.length ? Math.min(...values) : 0) - 1);
  const hi = Math.ceil((values.length ? Math.max(...values) : 0) + 1);
  const x = (t: number) => 36 + 260 * (t - minT) / (maxT - minT || 1);
  const y = (t: number) => 90 - 70 * (t - lo) / (hi - lo || 1);
  return { valid, minT, maxT, lo, hi, x, y };
}

export function temperaturePlotImage(frames: Frame[]) {
  const {valid, minT, maxT, lo, hi, x, y} = temperaturePlot(frames);
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(3,3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,320,160);
  ctx.fillStyle = ctx.strokeStyle = '#164f50';
  ctx.font = '10px sans-serif';
  ctx.beginPath();
  ctx.moveTo(36,15); ctx.lineTo(36,90); ctx.lineTo(302,90); ctx.stroke();
  ctx.fillText(hi+' °C',1,22); ctx.fillText(lo+' °C',1,90);
  ctx.fillText(minT+' ms',33,117);
  if (maxT !== minT) ctx.fillText(maxT+' ms',238,117);
  frames.forEach((f,i) => {
    const t = x(Number(f.input.vrijeme));
    if (!valid(f)) {ctx.fillText('×',t-3,102); return;}
    const v = y(f.output.temperatura), prev = frames[i-1];
    if (prev && valid(prev)) {
      ctx.beginPath(); ctx.moveTo(x(Number(prev.input.vrijeme)),y(prev.output.temperatura));
      ctx.lineTo(t,v); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(t,v,2.8,0,2*Math.PI); ctx.fill();
  });
  ctx.fillText('● prihvaćen uzorak     × odbačen uzorak',36,142);
  return Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
}
