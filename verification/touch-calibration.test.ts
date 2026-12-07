import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calibrationInputs, initialMapping, mappingSource, maxControlError, parsePixelPair, runCalibration,
} from '../src/grade4/touchCalibration';
import type { Inputs } from '../src/grade4/scenarios';

const paths = ['iot2', 'us2'] as const;
const positionKey = ({ x, y }: Inputs) => [x, y].join(',');

test('Z1.4 has three non-collinear references and two independent controls for each subject', () => {
  for (const path of paths) {
    const points = calibrationInputs(path);
    assert.deepEqual(points.map(p => p.point), ['R1', 'R2', 'R3', 'K1', 'K2']);
    assert.equal(new Set(points.map(positionKey)).size, 5);
    assert.ok(points.every((p, i) => i === 0 || Number(p.vrijeme) > Number(points[i - 1].vrijeme)));
    const [a, b, c] = points.map(p => ({ x: Number(p.x), y: Number(p.y) }));
    assert.notEqual((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), 0);
  }
  const iotControls = calibrationInputs('iot2').slice(3).map(positionKey);
  const usControls = calibrationInputs('us2').slice(3).map(positionKey);
  assert.ok(usControls.every(point => !iotControls.includes(point)));
});

for (const path of paths) {
  const fixX = path === 'iot2';
  const correction = mappingSource({ swap: false, flipX: fixX, flipY: !fixX });

  test('Z1.4 ' + path + ' repeats the same digitizer readings and corrects only the mirrored axis', () => {
    const inputs = calibrationInputs(path);
    const original = JSON.parse(JSON.stringify(inputs));
    const a = runCalibration(path, initialMapping, inputs);
    const b = runCalibration(path, correction, inputs);
    assert.deepEqual(a.map(f => f.input), original);
    assert.deepEqual(b.map(f => f.input), original);
    assert.deepEqual(inputs, original);
    assert.deepEqual(runCalibration(path, correction, original), b);
    for (const [i, { input, output }] of a.entries()) {
      const x = Number(input.x), y = Number(input.y);
      assert.equal(output.mappedX, fixX ? 239 - x : x);
      assert.equal(output.mappedY, fixX ? y : 319 - y);
      assert.equal(output.dx, output.mappedX - x);
      assert.equal(output.dy, output.mappedY - y);
      assert.deepEqual([b[i].output.rawX, b[i].output.rawY], [output.rawX, output.rawY]);
      assert.ok(Math.abs(b[i].output.mappedX - x) <= 2 && Math.abs(b[i].output.mappedY - y) <= 2);
    }
    assert.ok(maxControlError(a) > 2);
    assert.ok(maxControlError(b) <= 2);
  });

  test('Z1.4 ' + path + ' identifies wrong axis selection and reversal on held-out points', () => {
    const points = calibrationInputs(path);
    for (const swap of [false, true]) {
      for (const flipX of [false, true]) {
        for (const flipY of [false, true]) {
          const mapping = { swap, flipX, flipY };
          const frames = runCalibration(path, mappingSource(mapping), points);
          const isCorrect = !swap && flipX === fixX && flipY === !fixX;
          assert.equal(maxControlError(frames) <= 2, isCorrect, JSON.stringify(mapping));
        }
      }
    }
  });

  test('Z1.4 ' + path + ' also maps panel corners and unscripted touches', () => {
    const coordinates = [[0, 0], [239, 0], [0, 319], [239, 319], [119, 160]];
    const probes = coordinates.map(([x, y], i) => ({ point: 'D', x, y, vrijeme: 1000 * (i + 1) }));
    const result = runCalibration(path, correction, probes);
    assert.equal(result.length, coordinates.length);
    for (const [i, { output }] of result.entries()) {
      const [x, y] = coordinates[i];
      assert.equal(output.mappedX, x);
      assert.equal(output.mappedY, y);
      const sensorX = fixX ? 239 - x : x;
      const sensorY = fixX ? y : 319 - y;
      if (sensorX === 0) assert.equal(output.rawX, 200);
      if (sensorX === 239) assert.equal(output.rawX, 3900);
      if (sensorY === 0) assert.equal(output.rawY, 250);
      if (sensorY === 319) assert.equal(output.rawY, 3850);
    }
  });
}

test('Z1.4 reports the greatest absolute error on either control axis and excludes the reference points', () => {
  const inputs = calibrationInputs('iot2');
  const errors = [[114, -8], [-127, 2], [63, 1], [3, -18], [-12, 14]];
  const frames = inputs.map((input, i) => ({
    input, output: { dx: errors[i][0], dy: errors[i][1] },
  }));
  assert.equal(maxControlError(frames), 18);
  frames[3].output.dy = 0;
  assert.equal(maxControlError(frames), 14);
});

test('Z1.4 rejects unrecognised mappings and invalid panel coordinates before simulating', () => {
  const point = calibrationInputs('iot2')[0];
  assert.throws(() => runCalibration('iot2', 'unrecognised', [point]));
  const invalidFields: Inputs[] = [{ x: -1 }, { x: 240 }, { y: 320 }, { y: 2.5 }, { x: NaN }, { vrijeme: -1 }, { point: 'missing' }];
  for (const change of invalidFields) {
    assert.throws(() => runCalibration('iot2', initialMapping, [{ ...point, ...change }]));
  }
});

test('Z1.4 accepts in-range pixel pairs for predictions and optional keyboard probes', () => {
  assert.deepEqual(parsePixelPair(' 0, 0'), [0, 0]);
  assert.deepEqual(parsePixelPair('239, 319 '), [239, 319]);
  for (const invalid of ['', '240, 1', '1, 320', '1.5, 1', '12,', '0x1, 2', null])
    assert.equal(parsePixelPair(invalid), undefined);
});
