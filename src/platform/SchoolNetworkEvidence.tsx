import {annualContext} from '../putanje/yearProject';
import {YearPanel} from '../putanje/YearPanel';
import { FirstEvidence } from '../dvosati/FirstLessonPanel';
import { nativeId } from '../dvosati/native';
import { responseFile } from '../grading/snapshot';
import { projectCollectionVersion } from '../grading/collections';
import { ArchivedStationEvidence, StationEvidence, type ExerciseId } from '../lessons/CollectionMaterials';
import titles from '../lessons/iotUsTitles.json';
import { evidenceStatus, networkSubmission, readEvidenceRows, type NetworkSubmission } from '../network/submissionEvidence';
import type { SchoolWorkState } from './schoolSync';

export function AssignedStationEvidence({work}: {work: SchoolWorkState}) {
  const task = work.assignment.task, d = task.definition;
  if ((d.set !== 'iot' && d.set !== 'us') || !Object.hasOwn(titles, d.lessonId)) return null;
  if (annualContext(work.snapshot.project))return <YearPanel p={work.snapshot.project}/>;
  if (nativeId(work.snapshot.project) === 'C1-01') return <section><h5>Dokazi C1-01 · revizija {work.snapshot.revision}</h5><FirstEvidence project={work.snapshot.project}/></section>;
  const plan = networkSubmission(work);
  if (plan === 'unsupported' || (!plan && !projectCollectionVersion(d.set + '/' + d.lessonId, work.snapshot.project, task.rubric?.profileId)))
    return <p>Za inačicu rubrike ove dodjele učenički predložak nije dostupan.</p>;
  if(d.guideVersion==='sim30P'||d.guideVersion==='sim30R'||d.guideVersion==='sim30S'||d.guideVersion==='sim30T')return <StationEvidence id={d.lessonId as ExerciseId} track={d.set} guide={d.guideVersion} edition={work.assignment.target==='micropython'?'MicroPython':'Arduino'}/>;
  const guide = plan?.guide ?? 'v14';
  return <ArchivedStationEvidence id={d.lessonId as ExerciseId} guide={guide} edition={work.assignment.target === 'micropython' ? 'MicroPython' : 'Arduino'}/>;
}

export function SchoolNetworkEvidence({work, plan = networkSubmission(work)}: {work: SchoolWorkState; plan?: NetworkSubmission | 'unsupported'}) {
  if (!plan || annualContext(work.snapshot.project)) return null;
  if (plan === 'unsupported') return <p>Sadržaj ove inačice pokusa možeš pregledati u izvornim datotekama projekta.</p>;
  const {project, revision} = work.snapshot;
  const records = readEvidenceRows(project, plan.slots, work.assignment.task.definition.lessonId);
  const answer = /^[1-3]$/.test(project.files[responseFile] ?? '');
  const conclusion = project.files['zakljucak.txt']?.trim();
  const prediction = work.assignment.task.definition.lessonId === 'V2.1' && project.files['predvidjanje-http.txt']?.trim();
  return <section key={work.attempt.id + '/' + revision} className="school-network-evidence" aria-label={'Pokusi u reviziji ' + revision}>
    <h5>Pokusi u reviziji {revision}</h5>
    <ul>{plan.slots.map((capture,index) => {
      const record = records[index];
      if (record.status !== 'saved') return <li key={capture.file}><b>{capture.label}</b> · {evidenceStatus(record)}</li>;
      return <li key={capture.file}><details>
        <summary><b>{capture.label}</b> · {evidenceStatus(record)}</summary>
        {record.sameRunAs && <p>Za ovaj dio vježbe potrebno je zasebno pokretanje pločice.</p>}
        {record.boot && <p>Pokretanje uređaja <code>{record.boot}</code></p>}
        {record.excerpt ? <pre tabIndex={0} aria-label={'Učenički zapis · ' + capture.label}>{record.excerpt}</pre>
          : <p>Snimka je spremljena bez tekstualnog isječka za Word.</p>}
      </details></li>;
    })}</ul>
    <p>{answer ? 'Odgovor zabilježen' : 'Odgovor nedostaje'}</p>
    {(prediction || conclusion) && <details><summary>Učeničko obrazloženje</summary>
      {prediction && <><h6>Predviđanje prije pokusa</h6><p className="school-written-answer">{prediction}</p></>}
      {conclusion && <><h6>Zaključak</h6><p className="school-written-answer">{conclusion}</p></>}
    </details>}
  </section>;
}
