import {StationLab,stationExercise,stationProfile,validStationAction,type StationAction} from './stationLab';
import {
  MqttLab,
  isMqttProject,
  mqttExercise,
  mqttProfile,
  validMqttAction,
  type MqttAction,
} from './mqttLab';
import {
  HttpLab,
  httpExercise,
  httpProfile,
  maxActions,
  maxSteps,
  validAction,
  type Action,
} from './httpLab';
import { runNetworkBoard } from './httpExperiment';
import { runtimeAsset } from '../platform/assets';
import type { Project } from '../project/model';

let lab: HttpLab | MqttLab | StationLab | undefined, advance: (() => void) | undefined;
const pendingInputs: Extract<Action, { kind: 'input' }>[] = [];
function publish(busy = false) {
  self.postMessage({ type: lab instanceof StationLab ? 'station' : lab instanceof MqttLab ? 'mqtt' : 'http', view: lab!.view, busy });
}
function gate() {
  return new Promise<void>((ok) => {
    for (const input of pendingInputs.splice(0)) lab!.act(input);
    advance = ok;
    publish();
  });
}
async function start(project: Project, artifact: unknown) {
  const boot = Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('');
  const station=stationExercise(project);
  const service = station ? new StationLab(stationProfile(project),boot,station) : isMqttProject(project)
    ? new MqttLab(mqttProfile(project), boot, mqttExercise(project)!)
    : new HttpLab(httpProfile(project), boot, httpExercise(project));
  lab = service;
  let mp;
  if (project.language === 'micropython') {
    const r = await fetch(runtimeAsset('machine.py'));
    if (!r.ok) throw Error('Prilagodnik za MicroPython nije dostupan.');
    mp = {
      load: (await import(/* @vite-ignore */ runtimeAsset('runtime/micropython.mjs'))).loadMicroPython,
      machine: await r.text(),
    };
  }
  self.postMessage({ type: 'ready' });
  await gate();
  await runNetworkBoard(project, artifact, mp, service, maxSteps, async (stage, index) => {
    if (stage.frame) self.postMessage(stage.frame);
    if (stage.lines.length)
      self.postMessage({ type: 'console', text: stage.lines.map((l) => l.text).join('\n') + '\n' });
    if (index + 1 < maxSteps) await gate();
  });
  publish();
  self.postMessage({ type: 'done' });
}
self.onmessage = ({ data }) => {
  if (data.type === 'run' && !lab) {
    void start(data.project, data.artifact).catch((e) =>
      self.postMessage({ type: 'error', message: String(e?.message ?? e) }),
    );
    return;
  }
  if (!lab || !(lab instanceof StationLab ? validStationAction(data.action) : lab instanceof MqttLab ? validMqttAction(data.action) : validAction(data.action))) return;
  if (!advance) {
    if (data.action.kind === 'input' && pendingInputs.length < maxActions) pendingInputs.push(data.action);
    return;
  }
  const a: Action | MqttAction | StationAction = data.action;
  if (lab.view.recipe.actions.length >= maxActions) {
    lab.view.message = 'Pokus je dosegnuo 256 radnji. Spremi dokaz prije novog pokretanja.';
    publish();
    return;
  }
  const accepted = lab instanceof StationLab ? lab.act(a as StationAction) : lab instanceof MqttLab ? lab.act(a as MqttAction) : lab.act(a as Action);
  if (!accepted) return;
  if (a.kind === 'next') {
    const go = advance;
    advance = undefined;
    publish(true);
    go();
  } else publish();
};
