import guides from './studyGuides.json' with {type:'json'};
import type { PathId } from './catalog';

export interface StudyGuide {
  before: string;
  a: string;
  b: string;
  check: string;
  task?: string;
  proof?: string;
  us?: string;
  usTask?: string;
}
const entries: Record<string, StudyGuide> = guides;

export function studyFor(path: PathId, id: string): StudyGuide | undefined {
  if (!Object.hasOwn(entries, id)) return;
  const guide = entries[id];
  if (path === 'us2') return {...guide, task: guide.usTask ?? guide.task};
  return {...guide, us: undefined};
}
