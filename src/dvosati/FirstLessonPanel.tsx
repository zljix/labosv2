import { useState } from 'react';
import { captureFirst, evidenceLabels, firstEvidence, phase, switchPart } from './firstLesson';
import type { SimulationFrame } from '../circuit/compile';
import type { PracticeRun, SaveCapture } from '../lessons/CaptureButtons';
import type { Project } from '../project/model';
import { captureBuild, localBuildFile } from '../grading/local';

export interface FirstControls {
  run: PracticeRun;
  frame?: SimulationFrame;
  capture: SaveCapture;
  start: () => void;
  stop: () => void;
  edit: () => void;
  input: (temperature: number) => void;
  locked: boolean;
}
export function FirstEvidence({project}: {project: Project}) {
  return <ul>{evidenceLabels.map((label, i) => <li key={label}><b>{label}</b> · {firstEvidence(project, i)}</li>)}</ul>;
}
export function FirstLessonPanel({project, controls, save}: {project: Project; controls: FirstControls; save: (files: Record<string,string>) => void}) {
  const [message,setMessage] = useState(''), [busy,setBusy] = useState(false);
  const model = phase(project) === 'model';
  async function record(i: number) {
    setBusy(true);
    try {
      const files = captureFirst(project, controls.run, controls.frame, i);
      const built = await captureBuild(project);
      if (built) files[localBuildFile(false,i)] = JSON.stringify(built);
      await controls.capture(files, project);
      setMessage('Spremljen dokaz za ' + evidenceLabels[i] + '.');
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section><h3>{model ? '2. sat · Temperatura i odluka modela' : '1. sat · Moja poruka'}</h3>
    <p>{model ? 'Pokreni model. Odaberi temperaturu, pričekaj prikaz novog očitanja i zabilježi ga.' : 'Uredi tekst Pozdrav iz Labosa u glavnom programu. Ponovno pokreni pločicu i pričekaj dva ispisa vlastite poruke.'}</p>
    <fieldset disabled={busy || controls.locked}>
      <button onClick={controls.edit}>Uredi program</button><button onClick={controls.start}>Pokreni ispočetka</button>
      {model && [25,28].map(t => <button key={t} onClick={() => controls.input(t)}>Zadaj {t} °C</button>)}
      <pre aria-label="Ispis pokusa">{controls.run.consoleText.trim().split('\n').slice(-4).join('\n')}</pre>
      {(model ? [1,2] : [0]).map(i => <button key={i} onClick={() => void record(i)}>Zabilježi · {evidenceLabels[i]}</button>)}
      <button onClick={() => { controls.stop(); save(switchPart(project)); setMessage(''); }}>
        {model ? 'Vrati se na program P0' : 'Otvori V1.1 · drugi sat'}
      </button>
    </fieldset>
    <p role="status">{message}</p><FirstEvidence project={project}/>
    <p>Za nastavak na drugom računalu spremi školsku reviziju. Na kraju drugog sata preuzmi Word, priloži ga i zaključi predaju.</p>
  </section>;
}
