import type {Project} from '../project/model';

export const libraryChanges:Record<string,string> = {
  'V4.2':'U biblioteci postavi prag otvaranja na 28 °C. U programu A ispitaj zatvaranje na 26 °C, otvaranje na 28 °C i zadržavanje prethodnog stanja na 27 °C. Provjera zasebno poziva tvoju funkciju odluka.',
  'V4.3':'U programu A spremi početni pokus. U biblioteci postavi prag otvaranja na 28 °C. Za izmijenjeni pokus odaberi PROGRAM B i ispitni niz 25, 29, 27 i 26 °C. Provjera izvodi B i početni A s istom spremljenom bibliotekom.'
};

// The public function has two inputs, so both incoming states must be exercised
// between the thresholds. Only the main file of the grading copy is replaced.
export function libraryFunctionProbe(project:Project):Project {
  const main=project.language==='micropython'?[
    'from ventil import odluka',
    'from time import sleep_ms',
    'slucajevi = [(26, True), (28, False), (27, False), (27, True)]',
    'for i, (temperatura, prethodno) in enumerate(slucajevi):',
    '    print("LV42", i, int(bool(odluka(temperatura, prethodno))))',
    'while True:',
    '    sleep_ms(250)',
  ]:[
    '#include "ventil.h"',
    'void setup() {',
    '  Serial.begin(115200);',
    '  const float temperatura[] = {26, 28, 27, 27};',
    '  const bool prethodno[] = {true, false, false, true};',
    '  for (int i=0; i<4; i++) {',
    '    Serial.print("LV42 "); Serial.print(i); Serial.print(" ");',
    '    Serial.println(odluka(temperatura[i], prethodno[i]) ? 1 : 0);',
    '  }',
    '}',
    'void loop() { delay(250); }',
  ];
  return {...project,files:{...project.files,[project.entryFile]:main.join('\n')+'\n'}};
}
