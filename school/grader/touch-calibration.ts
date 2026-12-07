import type { PathId } from '../../src/grade4/catalog';
import type { Experiment, Experiments } from '../../src/grade4/experiments';
import type { Frame, Inputs } from '../../src/grade4/scenarios';
import {
  calibrationInputs, initialMapping, mappingSource, maxControlError, parsePixelPair, readMapping, runCalibration,
} from '../../src/grade4/touchCalibration';

function replay(path: PathId, experiment: Experiment | undefined, source: string): Frame[] {
  if (experiment?.kind !== 'koraci' || experiment.source !== source || !readMapping(source)) return [];
  const expected = calibrationInputs(path);
  if (experiment.inputs.length !== expected.length) return [];
  for (const [i, input] of experiment.inputs.entries()) {
    const target: Inputs = expected[i];
    if (Object.keys(input).length !== Object.keys(target).length ||
        !Object.entries(target).every(([key, value]) => input[key] === value)) return [];
  }
  return runCalibration(path, source, experiment.inputs);
}

function matchesPixels(answer: unknown, measured: number) {
  return typeof answer === 'string' && /^\d+$/.test(answer.trim()) && Number(answer) === measured;
}

function keepsOrientation(frames: Frame[]) {
  return frames.every((frame, i) => frames.slice(i + 1).every(other =>
    (['x', 'y'] as const).every(axis => {
      const direction = Math.sign(Number(other.input[axis]) - Number(frame.input[axis]));
      const key = axis === 'x' ? 'mappedX' : 'mappedY';
      return direction === Math.sign(other.output[key] - frame.output[key]);
    })
  ));
}

export function withinCalibrationTolerance(dx: number, dy: number) {
  return Math.abs(dx) <= 2 && Math.abs(dy) <= 2;
}

export function assessCalibration(path: PathId, source: string, pair: Experiments, answers: Inputs) {
  const initial = replay(path, pair.A, initialMapping);
  const hasInitial = initial.length > 0;
  const changed = hasInitial && source !== initialMapping;
  const final = changed ? replay(path, pair.B, source) : [];
  const hasFinal = final.length > 0;
  const controls = final.slice(3);
  const extra = hasFinal ? runCalibration(path, source, [{...final[3].input, x: 87, y: 171}]) : [];
  const correctChange = source === mappingSource({swap: false, flipX: path === 'iot2', flipY: path === 'us2'});
  const errorA = hasInitial ? maxControlError(initial) : NaN;
  const evidence = initial.slice(3).find(f => f.input.point === answers.maxPoint);
  const observations: [boolean, string][] = [
    [hasInitial && !!parsePixelPair(answers.prediction1) && !!parsePixelPair(answers.prediction2),
      'Upiši predviđeni par X, Y za svaku kontrolnu točku u početnom pokusu.'],
    [hasInitial, 'Zabilježi pokus A s početnim postavkama i svih pet zadanih dodira.'],
    [hasFinal && [...controls, ...extra].every(({output}) => withinCalibrationTolerance(output.dx, output.dy)),
      'Na kontrolnim točkama provjeri odstupanje po svakoj osi. Dopušteno je najviše 2 px.'],
    [hasFinal && keepsOrientation(final.slice(0, 3)),
      'Usporedi položaje R1, R2 i R3. Provjeri rastu li i padaju obje koordinate u ispravnom smjeru.'],
    [hasFinal && correctChange, 'Usporedi početno i završno preslikavanje i promijeni samo smjer obrnute osi.'],
    [hasFinal, 'Ponovi istih pet dodira sa završnim postavkama i zabilježi pokus B.'],
    [hasFinal && matchesPixels(answers.maxA, errorA) && matchesPixels(answers.maxB, maxControlError(final)),
      'Za svaki pokus upiši najveću apsolutnu pogrešku po osi među točkama K1 i K2.'],
    [hasFinal && !!evidence && Math.max(Math.abs(evidence.output.dx), Math.abs(evidence.output.dy)) === errorA,
      'U pokusu A odaberi kontrolnu točku na kojoj je izmjerena najveća pogreška.'],
  ];
  return observations.map(([pass, hint]) => ({pass, explanation: pass ? 'Potvrđeno ponovljenim pokusom.' : hint}));
}
