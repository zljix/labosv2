import { experimentSchool, type ExperimentState } from '../platform/experimentSchool';
import { parsePlcProject, type Project } from './project';
export type SchoolPanelState = ExperimentState<Project>;
const school = experimentSchool({
  database: 'labos-r4-skola',
  session: 'labos-r4-dodjela',
  parse: parsePlcProject,
  matches: (value, baseline, target) =>
    value.exercise === baseline.exercise &&
    (target === 'plc-choice' || target === 'plc-' + value.language.toLowerCase()),
});
export const {
  open: openSchoolPanel,
  queue: queueSchoolProject,
  deliver: deliverSchoolProject,
  refresh: refreshSchoolPanel,
  record: schoolRecord,
} = school;
