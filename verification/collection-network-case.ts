import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadMicroPython} from '../public/runtime/micropython.mjs';
import {replayHttp, replayMqtt, replayStation} from '../src/network/httpExperiment';
import {httpProfile, isHttpProject, newRecipe} from '../src/network/httpLab';
import {isMqttProject, mqttExercise, mqttProfile} from '../src/network/mqttLab';
import {stationExercise, stationProfile} from '../src/network/stationLab';
import {parseProject} from '../src/project/model';

const project = parseProject(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const artifact = project.files['s3-build.json'] && JSON.parse(project.files['s3-build.json']);
const runtime = project.language === 'micropython'
  ? {load: loadMicroPython, machine: readFileSync('public/machine.py', 'utf8')}
  : undefined;
const boot = '0000000000000001';
const station = stationExercise(project);

if (station) {
  const lab = await replayStation(project, artifact, runtime, {
    version: 1, exercise: station, profile: stationProfile(project), boot, actions: [{kind:'next'}, {kind:'next'}],
  });
  assert(lab.view.samples.some(sample => sample.paired && sample.pins));
  assert.equal(lab.view.tickets.length, 0);
} else if (isMqttProject(project)) {
  const lab = await replayMqtt(project, artifact, runtime, {
    version: 1, exercise: mqttExercise(project)!, profile: mqttProfile(project), boot, actions: [{kind:'next'}, {kind:'next'}],
  });
  assert(lab.view.observations.some(sample => sample.paired && sample.pins));
  assert.equal(lab.view.tickets.length, 0);
} else {
  assert(isHttpProject(project));
  const recipe = newRecipe(httpProfile(project), boot);
  recipe.actions = [{kind:'next'}];
  const lab = await replayHttp(project, artifact, runtime, recipe);
  assert.equal(lab.view.latest?.seq, 1);
  assert.equal(lab.view.tickets.length, 0);
}
