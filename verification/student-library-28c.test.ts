import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
import { browserInput, validateArtifact } from '../public/s3-contract.mjs';
import { sha256 } from '../public/avr-contract.mjs';
import { assessCollection, collectionProfile } from '../src/grading/collections';
import { runTrial } from '../src/grading/runTrial';
import { trialFile, trialSnapshot } from '../src/grading/snapshot';
import { libraryFile, libraryMain } from '../src/lessons/studentLibrary';
import type { Project } from '../src/project/model';
import { gradeJob } from '../school/grader/official';
import { jobFor } from './school-contract-fixture';

import registry from '../school/grader/profiles.json';
import { practicalWork } from './bench-28c-fixture';

function finishLibrary(project: Project) {
  const name = libraryFile(project);
  if (project.language === 'micropython') {
    project.files[name] = project.files[name]
      .replace('DOVRSENO = False', 'DOVRSENO = True')
      .replace(
        '    raise NotImplementedError("S1")',
        `    if not _number(raw) or not _number(offset) or not -55 <= raw <= 125:
        return (False, None)
    value = raw + offset
    return (True, value) if _number(value) and -55 <= value <= 125 else (False, None)`,
      )
      .replace(
        '    raise NotImplementedError("S2")',
        `    if type(target_open) is not bool: return None
    lo, hi, closed, opened = [config.get(k) for k in ('servo_min_us', 'servo_max_us', 'closed_us', 'open_us')]
    if not all(type(v) is int for v in (lo, hi, closed, opened)): return None
    if not (500 <= lo < hi <= 2500 and lo <= closed <= hi and lo <= opened <= hi and closed != opened): return None
    return opened if target_open else closed`,
      )
      .replace(
        '        raise NotImplementedError("S3")',
        `        if not self._ready: return 'NOT_READY'
        if type(target_open) is not bool: return 'BAD_TARGET'
        if self._config['servo_enabled'] and select_pulse(target_open, self._config) is None: return 'BAD_TARGET'
        self._io.apply_target(target_open)
        self._target_open = target_open
        return 'ACCEPTED'`,
      );
  } else {
    project.files[name] = project.files[name]
      .replace('BIBLIOTEKA_DOVRSENA = false', 'BIBLIOTEKA_DOVRSENA = true')
      .replace(
        '  (void)raw; (void)offsetC; (void)out;\n  return false;',
        `  float value = raw + offsetC;
  if (!std::isfinite(raw) || !std::isfinite(offsetC) || raw < -55 || raw > 125 ||
      !std::isfinite(value) || value < -55 || value > 125) return false;
  out = value;
  return true;`,
      )
      .replace(
        '  (void)t; (void)c; (void)out;\n  return false;',
        `  if (!validConfig(c) || (t != Target::Open && t != Target::Closed)) return false;
  out = t == Target::Open ? c.openUs : c.closedUs;
  return true;`,
      )
      .replace(
        '  (void)t;\n  return CommandStatus::NotReady;',
        `  if (!ready_) return CommandStatus::NotReady;
  if (t != Target::Open && t != Target::Closed) return CommandStatus::BadTarget;
  if (config_.servoEnabled) {
    int pulse;
    if (!hw_.servoAttached() || !selectPulse(t, config_, pulse)) return CommandStatus::BadTarget;
    hw_.writePulse(pulse);
  }
  hw_.targetLed(t == Target::Open);
  target_ = t;
  return CommandStatus::Accepted;`,
      );
  }
}

// The browser and the school compiler each validate the artifact against the student's complete source.
async function compileInBrowser(project: Project) {
  const { compileFiles } = await import('../prototypes/s3-offline/compiler.mjs');
  const input = browserInput(project);
  const pack = async (name: string) =>
    JSON.parse(await readFile('prototypes/s3-offline/release/' + name + '.json', 'utf8'));
  const core = await pack('core');
  const libs = await Promise.all(
    input.toolchain.libraries.map(async (l: { name: string; digest: string }) => {
      const lib = await pack('lib-' + l.name);
      assert.equal(lib.digest, l.digest);
      return { ...lib, name: l.name };
    }),
  );
  const bytes = await compileFiles(input.files, core, libs);
  return validateArtifact(project, {
    format: 'esp32-lab-s3-build',
    version: 3,
    boardId: input.boardId,
    boardProfile: input.boardProfile,
    fqbn: input.fqbn,
    toolchain: input.toolchain,
    inputHash: await sha256(JSON.stringify(input)),
    wasmHash: await sha256(bytes),
    wasmBytes: bytes.length,
    memoryBytes: 2097152,
    wasm: Buffer.from(bytes).toString('base64'),
    diagnostics: '',
    messages: [],
  });
}

test('delayed proxy cleanup belongs to the MicroPython run that created it', async (t) => {
  const cleanups: Array<(id: number) => void> = [];
  const registry = globalThis.FinalizationRegistry;
  t.after(() => { globalThis.FinalizationRegistry = registry; });
  globalThis.FinalizationRegistry = class<T> extends registry<T> {
    constructor(cleanup: (held: T) => void) {
      super(() => {});
      cleanups.push((id) => cleanup(id as T));
    }
  };

  const previous = await loadMicroPython({});
  const oldMap = (globalThis as any).proxy_js_map as Map<number, WeakRef<object>>;
  previous.pyimport('sys');
  previous.pyimport('os');
  const [sysId, osId] = [...oldMap.keys()].slice(-2);
  const nextLoad = loadMicroPython({});
  cleanups[0](sysId);
  const next = await nextLoad;
  next.pyimport('sys');
  const os = next.pyimport('os');
  const nextMap = (globalThis as any).proxy_js_map as Map<number, WeakRef<object>>;
  assert.equal(nextMap.get(osId)?.deref(), os);
  cleanups[0](osId);
  assert.equal(oldMap.has(sysId), false);
  assert.equal(oldMap.has(osId), false);
  assert.equal(nextMap.get(osId)?.deref(), os);
  assert.equal(typeof os.getcwd(), 'string');
});

for (const target of ['micropython', 's3-cpp']) {
  test(
    '28C library A/B and actual S1–S3 outputs · ' + target,
    {
      timeout: 240000,
      skip:
        target === 's3-cpp' &&
        !process.env.LAB_28C_BROWSER_COMPILER &&
        !process.env.LAB_28C_SCHOOL_COMPILER &&
        !process.env.LAB_S3_TOOLCHAIN_ROOT,
    },
    async () => {
      const project: Project = JSON.parse(
        await readFile('.build/school-catalog/iot-V4_2-' + target + '.json', 'utf8'),
      );
      const key = 'iot/V4.2',
        name = libraryFile(project),
        mp = target === 'micropython';
      finishLibrary(project);
      project.files[trialFile(0)] = trialSnapshot(project);
      project.files[project.entryFile] = libraryMain(mp, 'B');
      project.files[trialFile(1)] = trialSnapshot(project);
      if (!mp && !process.env.LAB_28C_BROWSER_COMPILER) {
        const result = await gradeJob(jobFor(project, collectionProfile(key, 3)), {
          root: process.cwd(),
          compile: true,
          s3Toolchain: process.env.LAB_S3_TOOLCHAIN_ROOT,
          clang: process.env.LAB_WASM_CXX,
          opt: process.env.LAB_WASM_OPT,
        });
        assert.equal(result.points, 10, JSON.stringify(result));
        return;
      }
      const mpResources = { load: loadMicroPython, machine: await readFile('public/machine.py', 'utf8') };
      const evaluate = () =>
        assessCollection(
          key,
          project,
          async (trial) => {
            const artifact = mp ? undefined : await compileInBrowser(trial.project);
            return runTrial(trial, artifact, 41, mpResources);
          },
          3,
          41,
        );
      const full = await evaluate();
      assert.deepEqual(
        full.criteria.map((c) => c.points),
        [3, 2, 3, 2],
        JSON.stringify(full),
      );
      project.files[name] += '\n';
      assert.deepEqual(
        (await evaluate()).criteria.map((c) => c.points),
        [0, 0, 0, 0],
      );
      if (mp) {
        project.files[name] = project.files[name].replace('value = raw + offset', 'value = raw');
        project.files[project.entryFile] = libraryMain(true, 'A');
        project.files[trialFile(0)] = trialSnapshot(project);
        assert.deepEqual(
          (await evaluate()).criteria.map((c) => c.points),
          [0, 2, 3, 0],
        );
      }
    },
  );
}

test(
  'all 38 school editions execute their published 28C criteria in the official worker',
  {
    timeout: 480000,
    skip: !process.env.LAB_28C_SCHOOL_COMPILER && !process.env.LAB_S3_TOOLCHAIN_ROOT,
  },
  async () => {
    let total = 0;
    const options = {
      root: process.cwd(),
      compile: true,
      s3Toolchain: process.env.LAB_S3_TOOLCHAIN_ROOT,
      clang: process.env.LAB_WASM_CXX,
      opt: process.env.LAB_WASM_OPT,
    };
    for (const profile of registry.profiles.filter((p) => p.checkerVersion === '28C.1')) {
      const [set, id] = profile.taskKey.split('/');
      for (const target of profile.targets) {
        const file = set + '-' + id.replace('.', '_') + '-' + target + '.json';
        const p: Project = JSON.parse(await readFile('.build/school-catalog/' + file, 'utf8'));
        if (profile.id.endsWith('@3')) {
          finishLibrary(p);
          p.files[trialFile(0)] = trialSnapshot(p);
          p.files[p.entryFile] = libraryMain(target === 'micropython', 'B');
          p.files[trialFile(1)] = trialSnapshot(p);
        } else {
          practicalWork(profile.taskKey, p);
        }
        const result = await gradeJob(jobFor(p, collectionProfile(profile.taskKey)), options);
        assert.equal(result.points, 10, profile.id + ' / ' + target + ' ' + JSON.stringify(result));
        total++;
      }
    }
    assert.equal(total, 38);
  },
);

test('C4-05 second C++ sketch reacts to a change in the linked student function', {timeout:120000,skip:!process.env.LAB_S3_TOOLCHAIN_ROOT},async()=>{
  const profile=registry.profiles.find(p=>p.id==='29B-iot-C4-05@2')!;
  const p:Project=JSON.parse(await readFile('.build/school-catalog/iot-C4-05-s3-cpp.json','utf8'));
  finishLibrary(p);
  p.files['dvosat-rad.json']=JSON.stringify({answer:'OPEN'});
  for(const [i,mode] of (['A','B'] as const).entries()){
    p.files[p.entryFile]=libraryMain(false,mode);p.files[trialFile(i)]=trialSnapshot(p);
  }
  const score=()=>gradeJob(jobFor(p,profile),{root:process.cwd(),compile:true,s3Toolchain:process.env.LAB_S3_TOOLCHAIN_ROOT});
  assert.equal((await score()).points,10);
  p.files['postaja_sim.h']=p.files['postaja_sim.h'].replace('uint32_t(us) *','uint32_t(us>1400 ? 1700 : 1200) *');
  for(const [i,mode] of (['A','B'] as const).entries()){
    p.files[p.entryFile]=libraryMain(false,mode);p.files[trialFile(i)]=trialSnapshot(p);
  }
  assert.equal((await score()).points,7);
});
