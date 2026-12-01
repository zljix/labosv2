import { experimentSchool, type ExperimentState } from '../platform/experimentSchool';
import { assignableUnits, type PathId } from './catalog';
import { jsonDraft, importDraft, type Draft } from './drafts';

export interface SchoolDocument {
  format: 'labos-putanje4';
  version: 1;
  id: string;
  target: 'postaja4';
  work: Record<string, unknown>;
}
export function documentOf(draft: Draft, id: string): SchoolDocument {
  const work = JSON.parse(jsonDraft(draft));
  work.checks = []; // The official record never takes client assertions as awarded points.
  return { format: 'labos-putanje4', version: 1, id, target: 'postaja4', work };
}
export function schoolDraft(doc: SchoolDocument) {
  const { path, unit } = doc.work;
  if (
    (path !== 'iot2' && path !== 'us2') ||
    typeof unit !== 'string' ||
    !assignableUnits(path).some((u) => u.id === unit)
  )
    throw Error('Nepoznata putanja ili vježba školske snimke.');
  return importDraft(JSON.stringify(doc.work), path, unit);
}
export function parseDocument(raw: unknown): SchoolDocument {
  const d = raw as SchoolDocument;
  if (
    !d ||
    d.format !== 'labos-putanje4' ||
    d.version !== 1 ||
    typeof d.id !== 'string' ||
    !d.id ||
    d.target !== 'postaja4' ||
    !d.work
  )
    throw Error('Nevaljana školska snimka putanje.');
  schoolDraft(d);
  return d;
}
export function isGrade4(value: unknown): value is PathId {
  return value === 'iot2' || value === 'us2';
}
export const school = experimentSchool({
  database: 'labos-putanje4-skola',
  session: 'labos-putanje4-dodjela',
  parse: parseDocument,
  matches: (d, old, target) =>
    target === 'postaja4' && d.work.path === old.work.path && d.work.unit === old.work.unit,
});
export type SchoolState = ExperimentState<SchoolDocument>;
