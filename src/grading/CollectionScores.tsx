import type { StationId } from '../network/stationLab';
import { unit2Sections, type Unit2Step } from '../network/unit2Sections';

export type CollectionStep = Unit2Step | 'B' | 'C' | 'S1' | 'S2' | 'S3';

interface Section {
  title: string;
  action: string;
  step: CollectionStep;
  criteria: readonly string[];
}

interface ScoredCriterion {
  id: string;
  points: number;
  maxPoints: number;
}

interface ScoreGroup extends Section {
  points: number;
  maxPoints: number;
}

const answer: Section = {
  title: 'Odgovor', action: 'Vrati se na odgovor', step: 3, criteria: ['tumacenje'],
};
const practice: Section[] = [
  {title: 'Početni pokus', action: 'Vrati se na početni pokus', step: 1, criteria: ['pocetni']},
  {title: 'Izmijenjeni pokus', action: 'Vrati se na izmijenjeni pokus', step: 2, criteria: ['izmjena']},
  answer,
];
const benchSections: Section[] = [
  {...practice[0], title:'Početni pokus i mjerenje', criteria:['pocetni','mjerenje']},
  {...practice[1], title:'Izmjena i usporedba', criteria:['izmjena','usporedba']},
  answer,
];
const librarySections: Section[] = [
  {title:'S1 · Korekcija', action:'Vrati se na korekciju', step:'S1', criteria:['S1']},
  {title:'S2 · Impuls', action:'Vrati se na odabir impulsa', step:'S2', criteria:['S2']},
  {title:'S3 · Naredba', action:'Vrati se na naredbu', step:'S3', criteria:['S3']},
  {title:'Programi A i B', action:'Vrati se na pokuse s bibliotekom', step:1, criteria:['AB']},
];
const labs: Section[] = [1, 2, 3].map(step => ({
  title: 'P' + step, action: 'Vrati se na P' + step, step, criteria: ['P' + step],
}));
const station: Record<StationId, Section[]> = {
  'V4.4': [
    {title: 'Uzorak i naredbe', action: 'Vrati se na uzorak i naredbe', step: 1,
      criteria: ['postaja.1', 'postaja.2', 'postaja.3', 'postaja.4', 'postaja.5']},
    {title: 'Odgoda i obnova nadzora', action: 'Vrati se na odgodu i obnovu nadzora', step: 2,
      criteria: ['postaja.6', 'postaja.7', 'postaja.8']},
    answer,
  ],
  'V4.5': [
    {title: 'Cilj i alarm', action: 'Vrati se na cilj i alarm', step: 1,
      criteria: ['postaja.1', 'postaja.2', 'postaja.3', 'postaja.4']},
    {title: 'Pogreška i povratak na senzor', action: 'Vrati se na pokus s pogreškom mjerenja', step: 2,
      criteria: ['postaja.5', 'postaja.6', 'postaja.7', 'postaja.8']},
    answer,
  ],
  'V4.6': [
    {title: 'Inačica A', action: 'Vrati se na inačicu A', step: 1,
      criteria: ['postaja.1', 'postaja.2', 'postaja.3', 'postaja.4']},
    {title: 'Inačica B', action: 'Vrati se na inačicu B', step: 'B', criteria: ['postaja.5', 'postaja.6']},
    {title: 'Inačica C', action: 'Vrati se na inačicu C', step: 'C', criteria: ['postaja.7', 'postaja.8']},
    answer,
  ],
};

export function collectionScores(taskKey: string, criteria: readonly ScoredCriterion[], version: number): ScoreGroup[] {
  const [track, exercise] = taskKey.split('/');
  const network = unit2Sections(taskKey, version);
  let sections: Section[];
  if (network) {
    sections = [...network, answer];
  } else if (criteria.some(c => c.id === 'mjerenje')) {
    sections = benchSections;
  } else if (criteria.some(c => c.id === 'S1')) {
    sections = librarySections;
  } else if (track === 'urs-lv') {
    sections = labs;
  } else if (track === 'iot' || track === 'us') {
    // The same exercise can still have an earlier rubric in a saved assignment.
    sections = Object.hasOwn(station, exercise) && criteria.some(c => c.id.startsWith('postaja.'))
      ? station[exercise as StationId] : practice;
  } else {
    return [];
  }

  const groups = sections.map(s => ({...s, points: 0, maxPoints: 0}));
  for (const criterion of criteria) {
    const group = groups.find(g => g.criteria.some(id => criterion.id === id || criterion.id.startsWith(id + '.')));
    // Other rubrics retain their complete, individual criterion list.
    if (!group) return [];
    group.points += criterion.points;
    group.maxPoints += criterion.maxPoints;
  }
  return groups.filter(g => g.maxPoints > 0);
}

export function CollectionScoreLine({groups}: {groups: ScoreGroup[]}) {
  if (!groups.length) return null;
  return <p className="score-breakdown">{groups.map(g => g.title + ' ' + g.points + '/' + g.maxPoints).join(' · ')}</p>;
}
