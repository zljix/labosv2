import type { Project } from '../project/model';
import { libraryFile, libraryMode } from '../lessons/studentLibrary';
import { savedTrial } from './snapshot';
import type { Trial, CheckResult } from './collections';

export const studentCriteria = [
  {
    id: 'S1',
    maxPoints: 3,
    description: 'S1 primjenjuje jednu korekciju te odbija nevaljano i izvanrasponsko mjerenje.',
  },
  {
    id: 'S2',
    maxPoints: 2,
    description: 'S2 odabire impuls za oba položaja i odbija nedopušteni cilj ili konfiguraciju.',
  },
  {
    id: 'S3',
    maxPoints: 3,
    description:
      'S3 prihvaća valjan cilj nakon inicijalizacije. Odbijena naredba čuva prethodno stanje i izlaze.',
  },
  {
    id: 'AB',
    maxPoints: 2,
    description:
      'Program A upravlja izlazom prema senzoru, program B prema vremenu. Oba pokusa koriste aktualnu inačicu iste učeničke biblioteke.',
  },
];
export const studentInstructions =
  'Dopuni S1–S3 u učeničkoj biblioteci. Pokreni A i spremi prvi pokus. Odaberi B, pokreni ga i spremi drugi pokus s istom dovršenom bibliotekom.';

export function studentProbe(p: Project, seed: number) {
  const raw = 20 + (seed % 8),
    offset = 1 + (seed % 3),
    closed = 1100 + (seed % 79),
    open = 1580 + (seed % 131);
  const py = `import vent_model_ucenik as vm
cfg = {'source':'DS18B20','dq_pin':4,'led_pin':21,'servo_pin':14,'servo_enabled':True,'sample_period_ms':2000,
       'offset_c':0.0,'servo_min_us':1000,'servo_max_us':2000,'closed_us':${closed},'open_us':${open}}
class Izlazi:
    source = "DS18B20"
    def __init__(self): self.values = []
    def setup(self, config): pass
    def apply_target(self, value): self.values.append(value)
    def close(self): pass
def s1():
    return (vm.corrected_temperature(${raw},${offset}) == (True,${raw + offset})
            and vm.corrected_temperature(-55,0)==(True,-55) and vm.corrected_temperature(125,1)==(False,None)
            and vm.corrected_temperature(-56,2)==(False,None) and vm.corrected_temperature(0,float('nan'))==(False,None)
            and vm.corrected_temperature(float('nan'),0)==(False,None) and vm.corrected_temperature(True,0)==(False,None))
def s2():
    bad = dict(cfg)
    bad['open_us'] = 2501
    same = dict(cfg)
    same['closed_us'] = same['open_us']
    return (vm.select_pulse(True,cfg)==${open} and vm.select_pulse(False,cfg)==${closed}
            and vm.select_pulse(9,cfg) is None and vm.select_pulse(True,bad) is None and vm.select_pulse(False,same) is None)
def s3():
    io = Izlazi()
    model = vm.VentModel(cfg, io)
    if model.set_target(True)!='NOT_READY' or io.values: return False
    if model.begin()!='READY' or model.set_target(True)!='ACCEPTED' or model.target() is not True: return False
    before = list(io.values)
    if not before or before[-1] is not True: return False
    if model.set_target(9)!='BAD_TARGET' or model.target() is not True or io.values!=before: return False
    return model.set_target(False)=='ACCEPTED' and model.target() is False and io.values[-1] is False
for i, run in enumerate((s1,s2,s3)):
    try: ok = run()
    except Exception: ok = False
    print('MJERA', i+1, 1 if ok else 0)
from time import sleep_ms
while True: sleep_ms(100)
`;
  const cpp = `#include "VentModelUcenik.h"
class Izlazi : public VentHardware {
public:
  bool led = false, attached = false; int calls = 0, pulse = 0;
  uint32_t now() const override { return 100; }
  bool sensorBegin() override { return true; }
  bool servoBegin(const Config&) override { attached=true; return true; }
  bool servoAttached() const override { return attached; }
  SensorRequest request() override { return {true,100}; }
  float readRaw() override { return ${raw}; }
  void writePulse(int value) override { pulse=value; calls++; }
  void targetLed(bool value) override { led=value; calls++; }
};
void setup(){
  Serial.begin(115200);
  Config cfg{0,${closed},${open},1000,2000,50,true}; float v=-999;
  bool s1=correctedTemperature(${raw},${offset},v) && v==${raw + offset} && correctedTemperature(-55,0,v) && v==-55;
  s1=s1 && !correctedTemperature(125,1,v) && v==-55 && !correctedTemperature(__builtin_nanf(""),0,v) && v==-55;
  s1=s1 && !correctedTemperature(-56,2,v) && v==-55 && !correctedTemperature(0,__builtin_nanf(""),v) && v==-55;
  int pulse=-999; Config bad=cfg; bad.openUs=2501; Config same=cfg; same.closedUs=same.openUs;
  bool s2=selectPulse(Target::Open,cfg,pulse) && pulse==${open} && selectPulse(Target::Closed,cfg,pulse) && pulse==${closed};
  s2=s2 && !selectPulse(static_cast<Target>(9),cfg,pulse) && pulse==${closed} && !selectPulse(Target::Open,bad,pulse) && pulse==${closed}
     && !selectPulse(Target::Closed,same,pulse) && pulse==${closed};
  Izlazi io; VentModel model(io);
  bool s3=model.setTarget(Target::Open)==CommandStatus::NotReady && io.calls==0 && model.begin(cfg)==InitStatus::Ready &&
    model.setTarget(Target::Open)==CommandStatus::Accepted && model.target()==Target::Open && io.led && io.pulse==${open};
  int before=io.calls;
  s3=s3 && model.setTarget(static_cast<Target>(9))==CommandStatus::BadTarget && io.calls==before && model.target()==Target::Open &&
     model.setTarget(Target::Closed)==CommandStatus::Accepted && model.target()==Target::Closed && !io.led && io.pulse==${closed};
  Serial.print("MJERA 1 "); Serial.println(int(s1)); Serial.print("MJERA 2 "); Serial.println(int(s2));
  Serial.print("MJERA 3 "); Serial.println(int(s3));
}
void loop(){delay(100);}
`;
  return { ...p, files: { ...p.files, [p.entryFile]: p.language === 'micropython' ? py : cpp } };
}
export async function studentResults(
  key: string,
  p: Project,
  run: (t: Trial) => Promise<CheckResult>,
  seed: number,
) {
  const snapshots = [0, 1].map((i) => {
    try {
      return savedTrial(p, i);
    } catch {
      return undefined;
    }
  });
  const file = libraryFile(p);
  const input = (i: number) => snapshots[i]?.project;
  const matches = (a?: Project) =>
    Boolean(
      a &&
        p.files[file]?.trim() &&
        a.files[file] === p.files[file] &&
        (p.language === 'micropython' || a.files['VentModelUcenik.h'] === p.files['VentModelUcenik.h']),
    );
  const active = snapshots.find((s) => matches(s?.project));
  if (!active) return [false, false, false, false];
  const base = { key, index: 0, version: 3, inputs: {}, label: '' };
  const verified = await run({
    ...base,
    project: studentProbe(active.project, seed),
    studentRun: 'provjera',
  });
  const flags = verified.conditions ?? [];
  let pair = false;
  if (
    matches(input(0)) &&
    matches(input(1)) &&
    libraryMode(input(0)!) === 'A' &&
    libraryMode(input(1)!) === 'B'
  ) {
    const a = await run({ ...base, project: input(0)!, studentRun: 'A' });
    const b = await run({ ...base, index: 1, project: input(1)!, studentRun: 'B' });
    pair = a.passed && b.passed;
  }
  return [flags[0] === true, flags[1] === true, flags[2] === true, pair];
}
