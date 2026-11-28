import { trialFile } from '../grading/snapshot';
import type { Project } from '../project/model';

export function SavedNetworkExcerpt({project, index, file, label}: {
  project: Project;
  index: number;
  file: string;
  label: string;
}) {
  const text = project.files[file];
  if (!project.files[trialFile(index)] || !text?.trim()) return null;
  return <details className="network-excerpt">
    <summary>{label}</summary>
    <pre>{text}</pre>
  </details>;
}
