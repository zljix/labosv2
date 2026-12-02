import type {Draft} from './drafts';
import {matchesStepInputs} from './experiments';
import type {Frame} from './scenarios';

export const isVoiceLesson = (id: string) => id === 'Z3.1' || id === 'Z3.2';
export const voiceColumns = ['Vrijeme (ms)', 'Prijepis', 'Namjera', 'Rasvjeta', 'Povratna poruka'];

export function voiceRow(frame: Frame): string[] {
  const {namjera, relej, odgovor} = frame.output;
  return [String(frame.input.vrijeme), String(frame.input.govor ?? '—'), String(namjera ?? '—'),
    relej === true ? 'Uključena' : relej === false ? 'Isključena' : 'Nepoznato stanje', String(odgovor ?? '—')];
}

export function savedVoiceRows(d: Draft, slot: 'A' | 'B') {
  const experiment = d.experiments?.[slot];
  const frames = (slot === 'A' ? d.voiceA : d.voiceB) ?? [];
  return experiment?.kind === 'koraci' && matchesStepInputs(frames, experiment.inputs) ? frames : [];
}
