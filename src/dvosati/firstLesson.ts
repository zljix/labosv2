import type { Project } from '../project/model';
import type { SimulationFrame } from '../circuit/compile';
import type { LiveInput } from '../circuit/model';
import { savedTrial, trialFile, trialSnapshot } from '../grading/snapshot';

export const firstId = 'C1-01';
export const evidenceLabels = ['P0 · poruka nakon pokretanja', 'V1.1 · hladni uzorak', 'V1.1 · topli uzorak'];
export const firstCriteria = [
  { id: 'poruka', description: 'Ponovno pokrenuti program ispisuje spremljenu vlastitu poruku.', maxPoints: 4 },
  { id: 'hladno', description: 'Pri 25 °C model očitava senzor, zatvara zaklopku i gasi LED.', maxPoints: 3 },
  { id: 'toplo', description: 'Pri 28 °C model očitava senzor, otvara zaklopku i pali LED.', maxPoints: 3 },
];
export const evidenceFile = (i: number) => 'c1-dokaz-' + i + '.txt';
export const phase = (p: Project) => p.files['c1-dio.txt'] === 'model' ? 'model' : 'poruka';
export function switchPart(p: Project) {
  const from = phase(p), to = from === 'poruka' ? 'model' : 'poruka';
  return { ['c1-' + from + '.txt']: p.files[p.entryFile], [p.entryFile]: p.files['c1-' + to + '.txt'], 'c1-dio.txt': to };
}
export function expectedTemperature(i: number) { return i === 1 ? 25 : 28; }
export function temperatureOf(p: Project, inputs: Record<string, LiveInput>) {
  const s = p.circuit.components.find(c => c.kind === 'ds18b20');
  return s && (inputs[s.id]?.temperature ?? s.properties.temperature);
}
export function modelEvidence(i: number, rows: string[], frame?: SimulationFrame) {
  const t = expectedTemperature(i), open = i === 2;
  const last = rows.filter(line => /T_C:/.test(line)).at(-1) ?? '';
  const row = /T_C:\s*([\d.]+)\s+cilj:\s*(OPEN|CLOSE)\b/.exec(last);
  const led = frame?.leds.led21?.currentMa, servo = frame?.servos?.servo;
  if (!row || Number(row[1]) !== t || row[2] !== (open ? 'OPEN' : 'CLOSE') || led == null ||
      !(open ? led > 0.35 : led < 0.05) || !servo?.powered || servo.pulseUs == null ||
      Math.abs(servo.pulseUs - (open ? 2000 : 1000)) > 28) return;
  return t + ' °C · ' + row[2] + ' · LED ' + (open ? 'uključena' : 'isključena') + ' · servo ' + (open ? '2' : '1') + ' ms';
}
export function captureFirst(p: Project, run: {runSource?: Project; inputs: Record<string, LiveInput>; consoleText: string}, frame: SimulationFrame | undefined, i: number) {
  if (!run.runSource || trialSnapshot(run.runSource) !== trialSnapshot(p)) throw Error('Pokreni trenutačni program prije spremanja dokaza.');
  const rows = run.consoleText.split('\n').map(l => l.trim()).filter(Boolean);
  let value: string | undefined;
  if (i === 0 && phase(p) === 'poruka') {
    const line = rows.at(-1);
    if (line && line === rows.at(-2) && line !== 'Pozdrav iz Labosa' && line.length <= 160) value = line;
  } else if (i > 0 && phase(p) === 'model' && temperatureOf(p, run.inputs) === expectedTemperature(i)) {
    value = modelEvidence(i, rows, frame);
  }
  if (!value) throw Error(i ? 'Pričekaj novo očitanje i provjeri temperaturu, LED i položaj serva.' : 'Promijeni poruku, ponovno pokreni program i pričekaj dva jednaka ispisa.');
  return { [trialFile(i)]: trialSnapshot(p, run.inputs), [evidenceFile(i)]: value };
}
export function firstReportLines(p: Project) {
  return evidenceLabels.flatMap((label,i) => {
    const lines = [label, firstEvidence(p,i)];
    try {
      const snapshot = savedTrial(p,i)?.project;
      if (snapshot) lines.push(snapshot.entryFile, ...snapshot.files[snapshot.entryFile].split('\n'));
    } catch { /* Include the missing-evidence label in a partial report. */ }
    return lines;
  });
}
export function firstEvidence(p: Project, i: number) {
  try {
    const text = p.files[evidenceFile(i)];
    if (text && savedTrial(p, i)) return text;
  } catch { /* Older or incomplete snapshots remain reviewable. */ }
  return 'Nedostaje dokaz';
}
