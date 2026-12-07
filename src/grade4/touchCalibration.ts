import { XPT2046 } from '../../public/xpt2046.mjs';
import type { PathId } from './catalog';
import type { Frame, Inputs } from './scenarios';
import { sampleEvents, timelineInputs } from './virtualTimeline';

const lastX = 239;
const lastY = 319;
const rawLimits = [200, 3900, 250, 3850];
const names = ['R1', 'R2', 'R3', 'K1', 'K2'];
const targets = {
  iot2: [[24, 40], [205, 40], [24, 266], [57, 112], [224, 294]],
  us2: [[38, 52], [198, 52], [38, 254], [200, 22], [69, 222]],
} as const;

export const calibrationDefaults = { prediction1: '', prediction2: '', maxA: '', maxB: '', maxPoint: '' };
type Mapping = { swap: boolean; flipX: boolean; flipY: boolean };

// This small declarative source is shown to the student and saved with each trial.
export function mappingSource({ swap, flipX, flipY }: Mapping) {
  return [
    'Ulaz za x, y = ' + (swap ? 'Y, X' : 'X, Y'),
    'Smjer x = ' + (flipX ? 'obrnut' : 'izravan'),
    'Smjer y = ' + (flipY ? 'obrnut' : 'izravan'),
  ].join('\n');
}
const mappings = new Map<string, Mapping>();
for (const swap of [false, true]) {
  for (const flipX of [false, true]) {
    for (const flipY of [false, true]) {
      const mapping = { swap, flipX, flipY };
      mappings.set(mappingSource(mapping), mapping);
    }
  }
}
export const initialMapping = mappingSource({ swap: false, flipX: false, flipY: false });

export function calibrationInputs(path: PathId) {
  const points = targets[path];
  return timelineInputs({}, sampleEvents(1000, 1000, points.length, i => ({
    point: names[i], x: points[i][0], y: points[i][1],
  })));
}
function pixel(value: unknown, limit: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > limit)
    throw Error('Cilj mora biti unutar zaslona 240 × 320.');
  return value;
}

export function runCalibration(path: PathId, source: string, inputs: Inputs[]): Frame[] {
  const mapping = mappings.get(source);
  if (!mapping) throw Error('Nepoznato preslikavanje koordinata.');
  if (path !== 'iot2' && path !== 'us2') throw Error('Nepoznata putanja pokusa.');
  if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > names.length)
    throw Error('Odaberi najviše pet točaka za mjerenje.');
  const touch = new XPT2046({ rawCalibration: rawLimits });
  return inputs.map(input => {
    if (!input || (!names.includes(String(input.point)) && input.point !== 'D') || typeof input.vrijeme !== 'number' ||
        !Number.isSafeInteger(input.vrijeme) || input.vrijeme < 0)
      throw Error('Nevaljana oznaka točke ili vrijeme dodira.');
    const x = pixel(input.x, lastX);
    const y = pixel(input.y, lastY);
    // The panel mounting reverses one physical axis before the ADC samples it.
    touch.input({ touchDown: true, touchX: path === 'iot2' ? lastX - x : x, touchY: path === 'us2' ? lastY - y : y });
    const { x: rawX, y: rawY } = touch.channels();
    const u = (rawX - rawLimits[0]) / (rawLimits[1] - rawLimits[0]);
    const v = (rawY - rawLimits[2]) / (rawLimits[3] - rawLimits[2]);
    const nx = mapping.swap ? v : u;
    const ny = mapping.swap ? u : v;
    const mappedX = Math.round(lastX * (mapping.flipX ? 1 - nx : nx));
    const mappedY = Math.round(lastY * (mapping.flipY ? 1 - ny : ny));
    return { input: { ...input }, output: { rawX, rawY, mappedX, mappedY, dx: mappedX - x, dy: mappedY - y } };
  });
}
export function readMapping(source: string): Readonly<Mapping> | undefined {
  return mappings.get(source);
}
export function maxControlError(frames: Frame[]) {
  const controls = frames.filter(f => f.input.point === 'K1' || f.input.point === 'K2');
  if (controls.length === 0) throw Error('Nedostaje mjerenje kontrolne točke.');
  return Math.max(...controls.map(({ output }) => Math.max(Math.abs(output.dx), Math.abs(output.dy))));
}

export const calibrationColumns = ['Točka', 'Cilj (px)', 'Sirovi X, Y', 'Izračunani položaj (px)', 'Δx, Δy (px)'];
export const calibrationRow = ({ input, output }: Frame) => [
  String(input.point), input.x + ', ' + input.y, output.rawX + ', ' + output.rawY,
  output.mappedX + ', ' + output.mappedY, output.dx + ', ' + output.dy,
];

// A prediction is entered before either control measurement is revealed.
export function parsePixelPair(value: unknown): [number, number] | undefined {
  if (typeof value !== 'string') return undefined;
  const match = /^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/.exec(value);
  if (!match) return undefined;
  const x = Number(match[1]);
  const y = Number(match[2]);
  return x <= lastX && y <= lastY ? [x, y] : undefined;
}
