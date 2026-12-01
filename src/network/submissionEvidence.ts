import {annualContext} from '../putanje/yearProject';
import { projectCollectionVersion } from '../grading/collections';
import { savedTrial, trialFile } from '../grading/snapshot';
import type { SchoolWorkState } from '../platform/schoolSync';
import type { Project } from '../project/model';
import { seriesNames } from './httpCourse';
import { readRecipe } from './httpLab';
import { mqttVersion, readMqttRecipe } from './mqttLab';
import { readStationRecipe, stationVersion } from './stationLab';

type Transport = 'program' | 'http' | 'mqtt' | 'station';
type Worksheet = 'v14' | 'v15' | 'v16' | 'v17';
interface Slot { label: string; file: string; transport: Transport }
export interface NetworkSubmission { guide: Worksheet; slots: Slot[] }
const slot = (label: string, file: string, transport: Transport): Slot => ({label, file, transport});
export const seriesSlots = {
  'V2.2': seriesNames.map((label, i) => slot(label, 'mrezna-serija-' + i + '.txt', 'http')),
  'V4.6': ['Inačica A · početni prag', 'Inačica B · promijenjeni prag', 'Inačica C · obnovljeni prag']
    .map((label, i) => slot(label, 'postaja-' + i + '.txt', 'station')),
};
export type SeriesExercise = keyof typeof seriesSlots;

export function networkSubmission(work: SchoolWorkState): NetworkSubmission | 'unsupported' | undefined {
  if(annualContext(work.snapshot.project))return;
  const task = work.assignment.task;
  const definition = task.definition;
  const key = definition.set + '/' + definition.lessonId;
  const station = stationVersion(key);
  const mqtt = mqttVersion(key);
  if (!station && !mqtt && key !== 'iot/V2.1' && key !== 'iot/V2.2') return;
  const version = projectCollectionVersion(key, work.snapshot.project, task.rubric?.profileId);
  if (!version) return 'unsupported';
  if (version === 1) return { guide: 'v14', slots: [
    slot('Početni pokus', 'pocetni-pokus.txt', 'program'),
    slot('Izmijenjeni pokus', 'izmijenjeni-pokus.txt', 'program'),
  ]};
  if (station === version) {
    return {guide:'v17', slots:definition.lessonId === 'V4.6'
      ? seriesSlots['V4.6'] : [slot('Pokus školske postaje', 'postaja-0.txt', 'station')]};
  }
  if (mqtt === version) {
    const mqttSlot = slot('MQTT pokus', 'mqtt-isjecak.txt', 'mqtt');
    return {guide:'v16', slots:key === 'iot/V2.3' ? [slot('HTTP pokus','http-isjecak.txt','http'), mqttSlot] : [mqttSlot]};
  }
  if (version === 2 && key === 'iot/V2.2')
    return {guide:'v15', slots:seriesSlots['V2.2']};
  if (version === 2 && (key === 'iot/V2.1' || key === 'iot/V2.3')) {
    const slots = [slot('HTTP pokus','mrezni-pokus.txt','http')];
    if (key === 'iot/V2.3') slots.push(slot('Lokalni MQTT model','izmijenjeni-pokus.txt','program'));
    return {guide:'v15', slots};
  }
  return 'unsupported';
}

export type SavedEvidence =
  | {status:'missing' | 'unreadable'}
  | {status:'saved'; excerpt?: string; boot?: string; sameRunAs?: string};

// Read only the saved capture for this slot. The editable excerpt is a pupil's note.
export function readEvidence(project: Project, capture: Slot, index: number, exercise: string): SavedEvidence {
  const raw = project.files[trialFile(index)];
  if (!raw) return {status:'missing'};
  try {
    if (!savedTrial(project, index)) return {status:'unreadable'};
    const data = JSON.parse(raw);
    let boot: string | undefined;
    if (capture.transport === 'program') {
      if (data.network || data.mqtt || data.station) return {status:'unreadable'};
    } else {
      const recipe = capture.transport === 'http' ? readRecipe(data.network, project)
        : capture.transport === 'mqtt' ? readMqttRecipe(data.mqtt, project) : readStationRecipe(data.station, project);
      if (!recipe || recipe.exercise !== exercise) return {status:'unreadable'};
      boot = recipe.boot;
    }
    const text = project.files[capture.file];
    return {status:'saved', boot, excerpt:text?.trim() ? text : undefined};
  } catch {
    return {status:'unreadable'};
  }
}

export function readEvidenceRows(project: Project, slots: Slot[], exercise: string): SavedEvidence[] {
  const firstCapture = new Map<string, string>();
  return slots.map((slot, index) => {
    const record = readEvidence(project, slot, index, exercise);
    if ((exercise === 'V2.2' || exercise === 'V4.6') && record.status === 'saved' && record.boot) {
      const previous = firstCapture.get(record.boot);
      if (previous) return {...record, sameRunAs: previous};
      firstCapture.set(record.boot, slot.label);
    }
    return record;
  });
}

export function evidenceStatus(record: SavedEvidence) {
  if (record.status === 'missing') return 'nedostaje snimka';
  if (record.status === 'unreadable') return 'nečitljiva ili neodgovarajuća snimka';
  if (record.status === 'saved' && record.sameRunAs) return 'isto pokretanje kao „' + record.sameRunAs + '”';
  return 'snimka spremljena';
}
