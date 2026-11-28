import { replay, step, type MPResources, type Stage, type Stimulus } from '../grading/replay';
import type { Project } from '../project/model';
import {StationLab,type StationRecipe} from './stationLab';
import { MqttLab, type MqttRecipe } from './mqttLab';
import { HttpLab, type Action, type Recipe } from './httpLab';

// The guided clock advances independently of the interval in the student program.
export async function runNetworkBoard(
  p: Project,
  artifact: any,
  mp: MPResources | undefined,
  lab: HttpLab | MqttLab | StationLab,
  count: number,
  after: (s: Stage, i: number) => void | Promise<void>,
) {
  const sensor = p.circuit.components.find((c) => c.kind === 'ds18b20')?.id;
  let inputIndex = 0;
  const inputs = () => {
    const out: Stimulus[] = [];
    for (const a of lab.view.recipe.actions.slice(inputIndex)) {
      if (a.kind === 'input' && sensor)
        out.push({
          component: sensor,
          ...(a.temperature !== undefined ? { temperature: a.temperature } : {}),
          ...(a.fault !== undefined ? { oneWireFault: a.fault } : {}),
        });
    }
    inputIndex = lab.view.recipe.actions.length;
    return out;
  };
  return replay(
    p,
    artifact,
    Array.from({ length: count }, (_, i) => step(i === 0 ? 1800 : 2000)),
    mp,
    { lab, inputs, end: after },
  );
}
export async function replayHttp(p: Project, artifact: any, mp: MPResources | undefined, recipe: Recipe) {
  const lab = new HttpLab(recipe.profile, recipe.boot, recipe.exercise);
  let cursor = 0;
  function beforeNext() {
    while (cursor < recipe.actions.length) {
      const a = recipe.actions[cursor++];
      lab.act(a);
      if (a.kind === 'next') break;
    }
  }
  const count = recipe.actions.filter((a: Action) => a.kind === 'next').length;
  beforeNext();
  if (count) await runNetworkBoard(p, artifact, mp, lab, count, beforeNext);
  return lab;
}

export async function replayMqtt(p: Project, artifact: any, mp: MPResources | undefined, recipe: MqttRecipe) {
  const lab = new MqttLab(recipe.profile, recipe.boot, recipe.exercise);
  let cursor = 0;
  function advance() {
    while (cursor < recipe.actions.length) {
      const action = recipe.actions[cursor++];
      lab.act(action);
      if (action.kind === 'next') break;
    }
  }
  advance();
  const count = recipe.actions.filter((a) => a.kind === 'next').length;
  if (count) await runNetworkBoard(p, artifact, mp, lab, count, advance);
  return lab;
}
export async function replayStation(p: Project, artifact: any, mp: MPResources | undefined, recipe: StationRecipe) {
  const lab = new StationLab(recipe.profile, recipe.boot, recipe.exercise);
  let cursor = 0;
  function advance() {
    while (cursor < recipe.actions.length) {
      const action = recipe.actions[cursor++];
      lab.act(action);
      if (action.kind === 'next') break;
    }
  }
  advance();
  const count = recipe.actions.filter((a) => a.kind === 'next').length;
  if (count) await runNetworkBoard(p, artifact, mp, lab, count, advance);
  return lab;
}
