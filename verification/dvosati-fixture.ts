import { readFileSync } from 'node:fs';
import { lightRun, type Light } from '../src/dvosati/station';
import type { Project } from '../src/project/model';

export function light(width: number, interval: number): Light {
  const o: Light = { kind: 'light', width, interval, predicted: 0 };
  return { ...o, predicted: lightRun(o).switches };
}

export function starter(track: string, id: string, target = 'micropython'): Project {
  return JSON.parse(
    readFileSync('.build/school-catalog/' + track + '-' + id + '-' + target + '.json', 'utf8'),
  );
}
