import {Workshop} from '../src/grade4/iot/Workshop';
import {isWorkshop} from '../src/grade4/iot/definitions';
import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { fourthYear } from '../src/putanje/plan';
import { fresh } from '../src/grade4/drafts';
import { iotPracticum } from '../src/grade4/iotPracticum';
import { rehearsalFor } from '../src/grade4/context/catalog';
import { LessonScene } from '../src/grade4/context/Scene';
import { BenchRehearsal } from '../src/grade4/context/BenchRehearsal';
import { frameView, framePicture } from '../src/grade4/context/FrameScene';
import { PlcContext } from '../src/grade4/context/PlcScene';
import { WebScene } from '../src/grade4/context/WebScene';
import { exerciseById } from '../src/plc/course';
import { isStation } from '../src/dvosati/guide';
import { StationPanel } from '../src/dvosati/StationPanel';
import HumidityLab from '../src/grade4/HumidityLab';
import WebLab from '../src/grade4/WebLab';
import {ExtensionLab} from '../src/grade4/ExtensionLab';
import {isExtension} from '../src/grade4/extensionScenarios';
import {PlanPilotLab} from '../src/grade4/PlanPilotLab';
import {isPlanPilot} from '../src/grade4/planPilots';
import {TouchBusLab} from '../src/grade4/TouchBusLab';
import {TouchCalibrationLab} from '../src/grade4/TouchCalibrationLab';
import ScenarioLab from '../src/grade4/ScenarioLab';
import type { Frame } from '../src/grade4/scenarios';

const idle = () => {};
test('Every annual slot opens its illustrated, actionable scene on the correct work surface', () => {
  const seen = new Set<string>();
  for (const path of ['iot2', 'us2'] as const) {
    for (const l of fourthYear(path)) {
      let element;
      if (l.kind === 'plc' && !isPlanPilot(l.id) && !isWorkshop(l.id)) {
        element = (
          <PlcContext
            id={exerciseById(l.id)!.id}
            power={false}
            ms={0}
            inputs={{}}
            outputs={{}}
            loads={{}}
            count={0}
          />
        );
      } else if (l.kind === 'postaja') {
        const ref = rehearsalFor(l.id);
        assert.ok(
          ref &&
            (ref === 'raw' ||
              ref === 'calibration' ||
              fourthYear(path).some((r) => r.id === ref && r.kind !== 'postaja')),
          l.id,
        );
        element = <BenchRehearsal id={l.id} path={path} />;
      } else {
        const draft = fresh(path, l.id),
          props = { draft, change: idle, run: idle, busy: false };
        const lab = isWorkshop(l.id) ? <Workshop id={l.id} d={draft} change={idle} disabled={false} run={idle}/> : isPlanPilot(l.id) ? <PlanPilotLab d={draft} change={idle} disabled={false}/> :
          isExtension(l.id) ? <ExtensionLab id={l.id} d={draft} change={idle} disabled={false}/> : l.id === 'Z1.4'  ? <TouchCalibrationLab d={draft} change={idle} disabled={false}/> : l.id==='Z1.3' ? <TouchBusLab d={draft} change={idle} disabled={false}/> : isStation(l.id) ? (
          <StationPanel d={draft} change={idle} disabled={false} />
        ) : l.id === 'Z5.3' ? (
          <HumidityLab draft={draft} change={idle} disabled={false} />
        ) : l.first.startsWith('I') ? (
          <WebLab {...props} draft={{ ...draft, unit: l.first }} practicum={iotPracticum[l.id]} />
        ) : (
          <ScenarioLab {...props} />
        );
        element = <LessonScene.Provider value={{ id: l.id }}>{lab}</LessonScene.Provider>;
      }
      const page = JSDOM.fragment(renderToStaticMarkup(element));
      const scenes = page.querySelectorAll('.lesson-scene');
      assert.equal(scenes.length, 1, path + '/' + l.id);
      assert.ok(scenes[0].querySelector('button, a[href]'), l.id);
      assert.equal(scenes[0].querySelectorAll('h2#g4-kontekst').length, 1);
      for (const img of scenes[0].querySelectorAll('img')) {
        const src = img.getAttribute('src');
        assert.ok(src && img.getAttribute('alt') && existsSync('public' + src), `${l.id}: ${src}`);
      }
      assert.equal(!!scenes[0].querySelector('.scene-rehearsal'), l.kind === 'postaja');
      seen.add(l.id);
    }
  }
  assert.equal(seen.size, 182);
});

test('Artwork follows the actual program output, even when it differs from the starter', () => {
  const input = { vrijeme: 500, lux: 25, prisutan: false, nacin: 'AUTO', prag: 200 };
  const off: Frame = { input, output: { relej: false } },
    on: Frame = { input, output: { relej: true } };
  assert.equal(framePicture('U8', off), 'prazna-ugasena');
  assert.equal(framePicture('U8', on), 'prazna-upaljena');
  assert.match(frameView('U8', on).title, /svijetli/);
  assert.equal(framePicture('U8', { input, output: {} }), undefined);
  const door = {
    input: { oznaka: '?', vrijeme: 500 },
    output: { odluka: 'odbijeno', otvoreno: true, servo_stupnjevi: 90 },
  };
  assert.equal(framePicture('U3', door), 'alt');
  assert.match(frameView('U3', door).title, /otključan/);
  assert.equal(framePicture('Z6', { input: {}, output: { vlagaTla_posto: 20, lokalniAlarm: false } }), 'alt');
});

test('Failed request shows actual status and stable SQLite counts without displaying a saved sample', () => {
  const request = { metoda: 'POST', putanja: '/mjerenja', tekst: '{}' };
  const html = renderToStaticMarkup(
    <WebScene
      target={{ id: 'I6.2' }}
      setups={[{ label: 'Pokus', request }]}
      run={idle}
      chosen={{ mode: 'request', request, name: 'Pokus' }}
      busy={false}
      error=""
      currentRequest={request}
      view={{
        bytes: new Uint8Array(),
        tables: {},
        migration: [],
        counts: { mjerenja: { before: 3, after: 3 } },
        response: { status: 400, tijelo: { greska: 'Vrijednost' } },
      }}
    />,
  );
  assert.match(html, /HTTP 400/);
  assert.match(html, /3 → 3/);
  assert.match(html, /data-stopped="true"/);
  assert.doesNotMatch(html, /class="scene-screen"/);
});
