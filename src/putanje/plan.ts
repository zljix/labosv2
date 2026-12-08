import third from './grade3.json';
import fourth from './grade4.json';
import type { ExerciseId } from '../lessons/collectionPlans';
import type { PathId } from '../grade4/catalog';
export type ThirdTrack = 'iot' | 'us';
export type ThirdLesson = (typeof third)[number];
export type FourthLesson = (typeof fourth)[number];
export const thirdYear = (track: ThirdTrack) =>
  third.filter((l) => l[track]).sort((a, b) => a[track] - b[track]);
export const fourthYear = (path: PathId) => fourth.filter((l) => l[path]).sort((a, b) => a[path] - b[path]);
// Keep the original plan for previously saved drafts, rubrics and historical reports.
// The active learning path includes only executable virtual exercises.
export const simulatorYear = (path: PathId): FourthLesson[] =>
  fourthYear(path).filter(l => l.kind !== 'postaja').map((l, i) => ({...l, [path]: i + 1}));
export const fourthLesson = (path: PathId, id: string) => fourth.find((l) => l.id === id && l[path] > 0);
export const thirdLesson = (track: ThirdTrack, id?: string) => third.find((l) => l.id === id && l[track] > 0);
export function parts(track: ThirdTrack, l: ThirdLesson): { track: ThirdTrack; exercise: ExerciseId }[] {
  const refs = [...new Set([l.first, l.second])];
  if (l.id === 'US1-20')
    return [
      { track: 'iot', exercise: 'V2.1' },
      { track: 'iot', exercise: 'V2.3' },
      { track, exercise: 'V3.7' },
    ];
  return refs.map((exercise) => ({ track, exercise: exercise as ExerciseId }));
}
export const kindName = (code: string) =>
  ({ P: 'samostalna provjera', V: 'vođeni uvod', R: 'praktični rad' })[code] ?? code;
export function fourthUrl(path: PathId, l: FourthLesson) {
  return l.kind === 'plc' && !/^PLC1[1-5]$/.test(l.id)
    ? '?' + new URLSearchParams({ plc: l.id, povratak: path })
    : '?' + new URLSearchParams({ putanja: path, vjezba: l.id });
}
