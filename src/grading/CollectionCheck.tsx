import {annualContext} from '../putanje/yearProject';
import {nativeId} from '../dvosati/native';
import { useEffect, useRef, useState } from 'react';
import type { Project } from '../project/model';
import { localAssessment } from './local';
import type { ArduinoCompiler } from '../runtime/useArduinoCompiler';
import { proposedGrade, defaultScale } from './marks';
import { collectionScores, CollectionScoreLine, type CollectionStep } from './CollectionScores';

export function CollectionCheck({
  taskKey,
  project,
  thresholds, version, compiler, go
}: {
  taskKey: string;
  project: Project;
  thresholds?: number[]; version: number; compiler: ArduinoCompiler; go: (step:CollectionStep)=>void;
}) {
  const [report, setReport] = useState<Awaited<ReturnType<typeof localAssessment>>>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    setReport(undefined);
    setError('');
    setBusy(false);
    return () => {
      controller.current?.abort();
      controller.current = undefined;
    };
  }, [taskKey, project.id, project.revision]);
  async function check() {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setError('');
    setReport(undefined);
    try {
      const r = await localAssessment(taskKey, project, c.signal, version, compiler);
      if (!c.signal.aborted) setReport(r);
    } catch (e) {
      if (!c.signal.aborted) setError((e as Error).message);
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  if (!version) return <p role="status">Ova dodjela koristi drugu inačicu rubrike. Za probnu provjeru otvori dodjelu u odgovarajućem školskom izdanju.</p>;
  const groups = report && !nativeId(project) && !annualContext(project) ? collectionScores(taskKey, report.criteria, version) : [];
  const next = groups.find(g => g.points < g.maxPoints);
  return (
    <section className="lesson-check collection-check">

      <button className="primary" disabled={busy} onClick={() => void check()}>
        {busy ? 'Provjeravam pokuse…' : 'Probno provjeri spremljene pokuse'}
      </button>
      {busy && (
        <button
          onClick={() => {
            controller.current?.abort();
            setBusy(false);
          }}
        >
          Prekini provjeru
        </button>
      )}
      <div role="status">
        {report && (
          <>
            <h4>
              {report.points} / {report.maxPoints} bodova · probna ocjena{' '}
              {proposedGrade(
                report.points,
                report.maxPoints,
                Array.isArray(thresholds) && thresholds.length === 4 ? thresholds : defaultScale
              )}
            </h4>
            {groups.length>0&&<CollectionScoreLine groups={groups}/>}
            {next && <button onClick={() => go(next.step)}>{next.action}</button>}
            <details><summary>Otvori sve kriterije</summary><ul>
              {report.criteria.map((c) => (
                <li key={c.id}><b>{c.points}/{c.maxPoints}</b> · {c.description}<br/>{c.explanation}</li>
              ))}
            </ul></details>
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!report&&<small>Probni rezultat. Službena ocjena školske predaje prikazuje se u odjeljku Moji bodovi.</small>}
    </section>
  );
}
