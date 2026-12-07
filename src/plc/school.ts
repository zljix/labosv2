import { experimentSchool, type ExperimentState } from '../platform/experimentSchool';
import type { Project } from './project';
import { parseVersionedPlcProject, type VersionedPlcProject, type R5Project } from './adapters/versioned-project';
import { r5SchoolMatch } from './profiles/course-r5';

export type SchoolPanelState = ExperimentState<Project>;
export type R5SchoolPanelState = ExperimentState<R5Project>;
export type VersionedSchoolPanelState = ExperimentState<VersionedPlcProject>;
export function matchesSchoolPanel(value:VersionedPlcProject,baseline:VersionedPlcProject,target:string){
  if(value.model==='PLC-700-R5'&&baseline.model==='PLC-700-R5')return r5SchoolMatch(value,baseline,target);
  return value.model==='PLC-700-R4'&&baseline.model==='PLC-700-R4'&&
    value.exercise===baseline.exercise&&value.version===baseline.version&&value.rubric===baseline.rubric&&
    (target==='plc-choice'||target==='plc-'+value.language.toLowerCase());
}
// Retain the original DB and session namespace: existing R4 pending requests
// and caches must remain accessible. The immutable snapshot chooses the parser.
const school = experimentSchool<VersionedPlcProject>({
  database: 'labos-r4-skola',
  session: 'labos-r4-dodjela',
  parse: parseVersionedPlcProject,
  matches: matchesSchoolPanel,
});
export const {
  open: openSchoolPanel,
  deliver: deliverSchoolProject,
  refresh: refreshSchoolPanel,
  record: schoolRecord,
} = school;
export function queueSchoolProject(state:VersionedSchoolPanelState,project:VersionedPlcProject,finish:boolean,word?:{name:string;base64:string}){
  if(finish&&project.model==='PLC-700-R5'&&(!project.experiments?.A?.events.length||!project.experiments?.B?.events.length))
    throw Error('Prije zaključavanja spremi oba pokusa A i B.');
  return school.queue(state,project,finish,word);
}
// Narrow only after checking the invariant; no conversion is performed.
export function sameSchoolModel<P extends VersionedPlcProject>(state:VersionedSchoolPanelState,previous:ExperimentState<P>):ExperimentState<P>{
  if(state.baseline.model!==previous.baseline.model||state.baseline.version!==previous.baseline.version||
    state.baseline.rubric!==previous.baseline.rubric||state.baseline.exercise!==previous.baseline.exercise||
    state.key!==previous.key||state.target!==previous.target||state.documentId!==previous.documentId)
    throw Error('Školska revizija pripada drugom modelu ili dodjeli.');
  return state as ExperimentState<P>;
}
