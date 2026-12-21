import { practicalWork } from './bench-28c-fixture';
import {stationExercise} from '../src/network/stationLab';
import {prepareStationWork} from './station-fixture';
import {prepareCourseWork} from './http-course-fixture';
import test from 'node:test';
import {mqttExercise} from '../src/network/mqttLab';
import {prepareMqttWork} from './mqtt-fixture';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { benchGroup } from '../src/grading/benchEvidence';
import { hasText } from '../src/grading/screen';
import oledFont from '../src/grading/oledFont.json';
import registry from '../school/grader/profiles.json';
import { gradingCoverage } from '../school/grader/coverage';
import { gradeJob } from '../school/grader/official';
import { jobFor } from './school-contract-fixture';
import {httpRecipe} from './http-fixture';
import { modifiedPractice } from './collection-solution-fixture';
import { practiceCriteria } from '../src/grading/practiceCriteria';
import type { ExerciseId } from '../src/lessons/collectionPlans';
import {displayLabel} from '../src/grading/displayLabel';
import {labSupportSnapshot} from '../src/grading/snapshot';
import {assessCollection, projectCollectionVersion, collectionProfile} from '../src/grading/collections';
import { trialFile, trialSnapshot, responseFile } from '../src/grading/snapshot';
import { defaultScale, proposedGrade } from '../src/grading/marks';
import { cleanCollectionSources } from '../src/platform/collectionPrivacy';
import type { Project } from '../src/project/model';

function starter(set: string, id: string, target = 'micropython', previousLibrary = false): Project {
  return JSON.parse(
    readFileSync('.build/school-catalog/' + set + '-' + id.replace('.', '_') + '-' + target + (previousLibrary && /^V4\.[23]$/.test(id) ? '-starija' : '') + '.json', 'utf8')
  );
}
async function official(key: string, p: Project, version?: number) {
  return gradeJob(jobFor(p, collectionProfile(key, version)), { root: process.cwd() });
}

test('OLED text recognises adjacent rows printed at the worksheet line spacing', () => {
  const width = 128,
    height = 32;
  const pixels = new Uint8Array(width * height);
  for (const [row, text] of ['MIN 992', 'MAX 1008'].entries()) {
    [...text].forEach((character, index) => {
      const glyph = oledFont[character as keyof typeof oledFont];
      glyph.forEach((column, x) => {
        for (let y = 0; y < 10; y++) {
          if (column & (1 << y)) pixels[(row * 8 + y) * width + index * 6 + x] = 1;
        }
      });
    });
  }
  const screen = {
    width,
    height,
    pixel: (x: number, y: number) => pixels[y * width + x],
    font: oledFont,
    glyphHeight: 10
  };
  for (const text of ['MIN', '992', 'MAX', '1008']) assert(hasText(screen, text), text);
  assert.equal(hasText(screen, '1009'), false);
});

test('every published collection/target has its own current executable rubric and sums to ten', () => {
  const matrix = gradingCoverage('test');
  // Active catalogue excludes the 63 archived path/target combinations.
  assert.deepEqual(matrix.totals, { exercises: 432, combinations: 796, supported: 796 });
  const archived = registry.profiles.filter(p => p.kind === 'physical-bench');
  assert(archived.length > 0, 'Historical physical rubrics must remain available');
  const archivedKeys = new Set(archived.map(p => p.taskKey));
  assert(matrix.collections.every(r => !archivedKeys.has(r.taskKey)),
    'Archived physical rubrics must not be offered as active assignments');
  const classic=matrix.collections.filter(r=>['iot','us','urs-lv'].includes(r.family)&&!['28E.2','29B.1','29B.2'].includes(r.grading.checkerVersion!));
  assert.equal(classic.length, 115);
  assert.equal(matrix.collections.filter(r=>r.family==='plc-r4').length,20);
  assert.equal(matrix.collections.filter(r=>r.family==='plc-r5').length,0);
  assert.equal(registry.profiles.filter(p=>p.kind==='plc-panel-r5').length,6,'Keep historical R5 rubrics');
  for (const row of classic) {
    const profile = collectionProfile(row.taskKey);
    assert.deepEqual(
      registry.profiles.find((p) => p.id === row.grading.profileId),
      profile
    );
    assert.equal(
      profile.criteria.reduce((n, c) => n + c.maxPoints, 0),
      10
    );
    assert(profile.targets.includes(row.target));
  }
  assert.deepEqual(
    [0, 4, 5, 6, 6.5, 7.9, 8, 9, 10].map((n) => proposedGrade(n, 10, defaultScale)),
    [1, 1, 2, 2, 3, 3, 4, 5, 5]
  );
  assert.equal(proposedGrade(7, 10, [40, 55, 70, 85]), 4);
});

test('school checks the two saved MicroPython programs independently of editable output and current source', async () => {
  const p = starter('iot', 'P0'),
    key = 'iot/P0';
  p.files['pocetni-pokus.txt'] = 'Pozdrav iz Labosa';
  p.files['izmijenjeni-pokus.txt'] = 'Moj uspješan pokus';
  assert.equal((await official(key, p)).points, 0);
  p.files[trialFile(0)] = trialSnapshot(p);
  p.files[responseFile] = '2';
  p.files[trialFile(1)] = trialSnapshot(p);
  assert.equal((await official(key, p)).points, 5);
  p.files['main.py'] = p.files['main.py'].replace('Pozdrav iz Labosa', '3.e').replace('1000', '2000');
  p.files[trialFile(1)] = trialSnapshot(p);
  p.files['main.py'] = 'print("nespremljena izmjena")';
  const correct = await official(key, p);
  assert.equal(correct.status, 'evaluated', JSON.stringify(correct));
  assert.equal(correct.points, 10);
  assert.deepEqual(
    correct.criteria.map((c: any) => c.points),
    [3, 5, 2]
  );
  p.files[trialFile(0)] = '{bad';
  p.files[responseFile] = '3';
  assert.equal((await official(key, p)).points, 5);
});

test('S3 C++ uses the installed binary bound to the saved source and does not grade an unavailable compiler as zero', async () => {
  const p = starter('us', 'P0', 's3-cpp');
  p.files[trialFile(0)] = trialSnapshot(p);
  assert.equal((await official('us/P0', p)).points, 3);
  p.files['main.ino'] = p.files['main.ino'].replace('Pozdrav iz Labosa', 'Promjena');
  p.files[trialFile(1)] = trialSnapshot(p);
  p.files['pokus-poslije-build.json'] = p.files['s3-build.json'];
  const result = await official('us/P0', p);
  assert.equal(result.points, null);
  assert.equal(result.status, 'technical_error');
});

test('a completed or missing PLC level cannot substitute for another saved level', async () => {
  const p = starter('urs-lv', 'LV16');
  const decl = p.files['deklaracije.txt'].replace(
    'END_VAR',
    'Ready : BOOL;\nRequest : BOOL;\nWaitStart : TON;\nFaultLatched : BOOL;\nReset : BOOL;\nEND_VAR'
  );
  const edge = 'StartEdge := Start AND NOT StartOld; StartOld := Start;';
  const control =
    'IF NOT StopOK OR NOT ProtectionOK THEN Request := FALSE; ELSIF StartEdge THEN Request := TRUE; END_IF;';
  const timer = 'WaitStart(IN := Request, PT := T#2s); Motor := WaitStart.Q;';
  for (const n of [1, 2, 3]) p.files['P' + n + '-deklaracije.txt'] = decl;
  p.files['P1-program.txt'] = p.files['program.txt'] + '\nReady := StopOK AND ProtectionOK AND NOT Motor;';
  p.files['P2-program.txt'] = [edge, control, timer].join('\n');
  p.files['P3-program.txt'] = [
    edge,
    'IF NOT ProtectionOK THEN FaultLatched := TRUE; ELSIF Reset AND StopOK AND NOT Start THEN FaultLatched := FALSE; END_IF;',
    'IF FaultLatched OR NOT StopOK OR NOT ProtectionOK THEN Motor := FALSE; ELSIF StartEdge THEN Motor := TRUE; END_IF;'
  ].join('\n');
  const report = await official('urs-lv/LV16', p);
  assert.deepEqual(report.criteria?.map((c: any) => c.points), Array(10).fill(1), JSON.stringify(report));
  const old = () => gradeJob(jobFor(p, collectionProfile('urs-lv/LV16', 1)), {root: process.cwd()});
  const legacy = await old();
  assert.deepEqual(
    legacy.criteria?.map((c: any) => c.points),
    [3, 3, 4],
    JSON.stringify(report)
  );
  p.files['P2-program.txt'] = p.files['P1-program.txt'];
  delete p.files['P3-program.txt'];
  assert.equal((await old()).points, 3);
  assert((await official('urs-lv/LV16',p)).criteria.filter((c:any)=>c.id.startsWith('P3.')).every((c:any)=>c.points===0));
});

test('saving an offline snapshot for school removes temporary binaries and redacts nested station settings', () => {
  const p = starter('iot', 'P0');
  p.files['wifi.py'] = 'WIFI_PASSWORD = "tajna"';
  p.files[trialFile(0)] = trialSnapshot(p);
  p.files['pokus-prije-build.json'] = 'binary';
  cleanCollectionSources(p);
  assert.equal(p.files['pokus-prije-build.json'], undefined);
  assert(!p.files[trialFile(0)].includes('tajna'));
  assert(JSON.parse(p.files[trialFile(0)]).files['main.py']);
});

test('published MicroPython worksheets retain full points under their original assignment rubrics', async () => {
  const failures = [];
  for (const id of Object.keys(practiceCriteria) as ExerciseId[]) {
    const track = id.startsWith('V3.') ? 'us' : 'iot',
      p = starter(track, id, 'micropython', true);
    const mqtt=mqttExercise(p);
    const station=stationExercise(p);
    if(station){prepareStationWork(p,station);}
    else if(mqtt){prepareMqttWork(p,mqtt);}
    else if (id === 'V2.2') {
      prepareCourseWork(p, id);
    } else {
      p.files[trialFile(0)] = trialSnapshot(p);
      if (id === 'V2.1') {
        const data = JSON.parse(p.files[trialFile(0)]);
        data.network = httpRecipe(p);
        p.files[trialFile(0)] = JSON.stringify(data);
      }
      const inputs = id === 'V2.1' ? {} : modifiedPractice(id, p);
      p.files[trialFile(1)] = trialSnapshot(p, inputs);
      p.files[responseFile] = String(practiceCriteria[id].answer + 1);
    }
    const key = track + '/' + id;
    const previous = /^V4\.[23]$/.test(id) ? 2 : benchGroup(key) ? 1 : undefined;
    const r = await official(key, p, previous);
    if (r.points !== 10)
      failures.push([id, r.status, r.criteria?.filter((c: any) => !c.passed).map((c: any) => c.id)]);
  }
  assert.deepEqual(failures, []);
});
test(
  'Nano re-compiles three independent LED sketches before scoring their actual electrical waveform',
  { skip: !process.env.LAB_ARDUINO_CLI, timeout: 180000 },
  async () => {
    const p = starter('urs-lv', 'LV01', 'nano');
    const blink = (times: string) =>
      `void setup(){pinMode(13, OUTPUT);}\nvoid loop(){for(byte i=0;i<${times};i++){digitalWrite(13,HIGH);delay(200);digitalWrite(13,LOW);delay(200);}delay(1000);}`;
    p.files['P1-program.txt'] =
      'void setup(){pinMode(13, OUTPUT);} void loop(){digitalWrite(13,HIGH);delay(200);digitalWrite(13,LOW);delay(200);}';
    p.files['P2-program.txt'] = blink('2');
    p.files['P3-program.txt'] = 'const byte BROJ_TREPTAJA=3;\n' + blink('BROJ_TREPTAJA');
    const job = jobFor(p, collectionProfile('urs-lv/LV01', 1));
    const r = await gradeJob(job, {
      root: process.cwd(),
      compile: true,
      cli: process.env.LAB_ARDUINO_CLI,
      data: process.cwd() + '/avr-env/data'
    });
    assert.deepEqual(
      r.criteria?.map((c: any) => c.points),
      [3, 3, 4],
      JSON.stringify(r)
    );
  }
);

test(
  'Nano motor duty cycle stops during running and idle phases',
  {
    skip: !process.env.LAB_ARDUINO_CLI,
    timeout: 150000
  },
  async () => {
    const p = starter('urs-lv', 'LV14', 'nano');
    p.files['P3-program.txt'] = p.files[p.entryFile].replace(
      '  if (pwm > 0)',
      [
        '  static unsigned long start = 0;',
        '  static bool inCycle = false;',
        '  if (pwm > 0 && !inCycle) start = millis();',
        '  inCycle = pwm > 0;',
        '  if ((millis() - start) % 3000 >= 2000) pwm = 0;',
        '  if (pwm > 0)'
      ].join('\n')
    );
    const r = await gradeJob(jobFor(p, collectionProfile('urs-lv/LV14')), {
      root: process.cwd(),
      compile: true,
      cli: process.env.LAB_ARDUINO_CLI,
      data: process.cwd() + '/avr-env/data'
    });
    assert.deepEqual(
      r.criteria?.map((c: any) => c.points),
      [0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
      JSON.stringify(r)
    );
  }
);

test('LV01 awards all grades on compiled Nano programs; an unused for loop earns no structural point', {
  skip: !process.env.LAB_ARDUINO_CLI, timeout: 450000
}, async () => {
  const key='urs-lv/LV01', p=starter('urs-lv','LV01','nano');
  const setup='void setup(){pinMode(13,OUTPUT);}';
  const blink='digitalWrite(13,HIGH);delay(200);digitalWrite(13,LOW);delay(200);';
  const group=(n:string, gap:number)=>'void loop(){for(byte i=0;i<'+n+';i++){'+blink+'}delay('+gap+');}';
  const cases=[
    {score:0,levels:[p.files[p.entryFile], '', '']},
    {score:5,levels:[setup+'void loop(){'+blink+'}',setup+group('2',600),'']},
    {score:7,levels:[setup+'void loop(){'+blink+'}',setup+group('2',1000),setup+'void loop(){'+blink.repeat(3)+'for(;;) delay(1000);}']},
    {score:8,levels:[setup+'void loop(){'+blink+'}',setup+group('2',1000),setup+group('3',600)]},
    {score:9,levels:[setup+'void loop(){'+blink+'}',setup+group('2',1000),'const byte BROJ_TREPTAJA=3; void unused(){for(int i=0;i<BROJ_TREPTAJA;i++){'+blink+'}}'+setup+group('3',1000)]},
    {score:10,levels:[setup+'void loop(){'+blink+'}',setup+group('2',1000),'const byte BROJ_TREPTAJA=3;'+setup+group('BROJ_TREPTAJA',1000)]}
  ];
  // Compare the public shared runner and the independent official compile/replay.
  const {compileProject}=await import('../scripts/avr-compile.mjs');
  const {inputHash}=await import('../public/avr-contract.mjs');
  const {runTrial}=await import('../src/grading/runTrial');
  const cache=new Map<string,any>();
  const grades=new Set<number>();
  for (const {score,levels} of cases) {
    levels.forEach((source,i)=>{p.files['P'+(i+1)+'-program.txt']=source;});
    const local=await assessCollection(key,p,async trial=>{
      const hash=await inputHash(trial.project);
      if(!cache.has(hash))cache.set(hash,await compileProject(trial.project,{cli:process.env.LAB_ARDUINO_CLI}));
      return runTrial(trial,cache.get(hash),123);
    },2);
    const remote=await gradeJob(jobFor(p,collectionProfile(key,2)),{root:process.cwd(),compile:true,cli:process.env.LAB_ARDUINO_CLI,data:process.cwd()+'/avr-env/data'});
    assert.equal(local.points,score,JSON.stringify(local)); assert.equal(remote.points,score,JSON.stringify(remote));
    assert.deepEqual(remote.criteria.map((c:any)=>c.points),local.criteria.map(c=>c.points));
    grades.add(proposedGrade(score,10,defaultScale));
  }
  assert.deepEqual([...grades],[1,2,3,4,5]);
});

test('OLED and TFT use the technical label saved with P1 after the editable name changes', {
  skip: !process.env.LAB_ARDUINO_CLI, timeout: 200000
}, async () => {
  for(const [id,entered,expected] of [['LV02','Željka','Zeljka'],['LV07','TŽ','TZ']]) {
    const p=starter('urs-lv',id,'nano'), source=p.files[p.entryFile];
    assert.equal(displayLabel(id,entered),expected);
    p.files['P1-program.txt']=id==='LV02'
      ? source.replace('URS - OLED',expected).replace('display.setTextSize(2);','display.setTextSize(1);').replace('display.print(millis() / 1000);','display.print("4.f");')
      : source.replace('tft.print("RELEJ");','tft.print("'+expected+'");').replace('ST77XX_GREEN','ST77XX_BLUE').replace('ST77XX_RED','ST77XX_WHITE');
    p.files['P1-sklop.json']=labSupportSnapshot(p,displayLabel(id,entered));
    p.files['oznaka-prikaza.txt']='XY';
    const key='urs-lv/'+id, options={root:process.cwd(),compile:true,cli:process.env.LAB_ARDUINO_CLI,data:process.cwd()+'/avr-env/data'};
    const report=await gradeJob(jobFor(p,collectionProfile(key,2)),options);
    assert.equal(report.points,3,JSON.stringify(report));
    assert.equal(projectCollectionVersion(key,p,collectionProfile(key,1).id),1);
    const old=await gradeJob(jobFor(p,collectionProfile(key,1)),options);
    assert.equal(old.points,0);
  }
});

test('V4.2 checks the library function and V4.3 reuses one file with a different input sequence',async t=>{
  const root=process.cwd(),s3Toolchain=process.env.LAB_S3_TOOLCHAIN_ROOT;
  for(const target of ['micropython','s3-cpp'])await t.test(target,{skip:target==='s3-cpp'&&!s3Toolchain,timeout:240000},async()=>{
    for(const id of ['V4.2','V4.3'] as const){
      const project=starter('iot',id,target,true), key='iot/'+id;
      const grade=(version:number)=>gradeJob(jobFor(project,collectionProfile(key,version)),{root,compile:true,s3Toolchain});
      project.files[trialFile(0)]=trialSnapshot(project);
      const inputs=modifiedPractice(id,project);
      project.files[trialFile(1)]=trialSnapshot(project,inputs);
      project.files[responseFile]=String(practiceCriteria[id].answer+1);
      const full=await grade(2);
      assert.equal(full.points,10,JSON.stringify(full));
      if(id==='V4.2'){
        // A keeps working with a private copy; the submitted library is wrong at 27 °C.
        const mp=target==='micropython',lib=mp?'ventil.py':'ventil.h';
        if(mp)project.files[project.entryFile]=project.files[project.entryFile].replace('from ventil import odluka, korekcija',project.files[lib]);
        else project.files[project.entryFile]=project.files[project.entryFile].replace('#include "ventil.h"',project.files[lib]);
        project.files[lib]=project.files[lib].replace(mp?'return prethodno':'return prethodno;',mp?'return False':'return false;');
        project.files[trialFile(1)]=trialSnapshot(project,inputs);
        assert.equal((await grade(2)).points,5);
      }else{
        project.files[project.entryFile]=project.files[project.entryFile].replace('25.0, 29.0, 27.0, 26.0','25.0, 27.0, 26.5, 26.0');
        project.files[trialFile(1)]=trialSnapshot(project,inputs);
        assert.equal((await grade(2)).points,5);
        assert.equal((await grade(1)).points,10);
      }
    }
  });
});

test('the official checker grades all fifteen practical worksheets and rejects a missing bench record', async () => {
  const profiles=registry.profiles.filter(p=>p.checkerVersion==='28C.1' && p.id.endsWith('@2'));
  assert.equal(profiles.length,15);
  for(const profile of profiles) {
    const [set,id]=profile.taskKey.split('/');
    const p=practicalWork(profile.taskKey,starter(set,id));
    const full=await official(profile.taskKey,p);
    assert.deepEqual(full.criteria?.map((c:{points:number})=>c.points),[2,1,3,2,2],profile.id+' '+JSON.stringify(full));
    if(id==='V1.5' && set==='iot') {
      delete p.files['mjerni-pokusi.json'];
      const partial=await official(profile.taskKey,p);
      assert.deepEqual(partial.criteria?.map((c:{points:number})=>c.points),[2,0,3,0,2]);
    }
  }
});
