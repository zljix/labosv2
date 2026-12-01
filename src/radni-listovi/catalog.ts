import rows from './lessons.json';
import starters from './starters.json';
import { planFor } from '../plc/lessonPlan';
import type { ExerciseId } from '../plc/course';

export interface Worksheet {
  code: string;
  title: string;
  goal: string;
  example: string;
  proof: string;
  change?: string;
  probe?: string;
}
export const worksheets: Readonly<Record<string, Worksheet>> = rows;
export const starterCodes: Readonly<Record<string, string>> = starters;
const byCode = new Map(Object.values(worksheets).map((row) => [row.code, row]));
export function worksheetByCode(code: string) {
  return byCode.get(code);
}
export function worksheetFor(key: string): Worksheet | undefined {
  return Object.hasOwn(worksheets, key) ? worksheets[key] : byCode.get(starterCodes[key]);
}
export function stages(row: Worksheet): [string, string][] {
  if (row.code.startsWith('PLC')) {
    let total = 0;
    return planFor(row.code as ExerciseId).parts.map((p) => {
      const from = total;
      total += p.minutes;
      return [from + '–' + total + ' min · ' + p.label + ' · ' + p.title, p.activity + ' ' + p.evidence];
    });
  }
  if (row.code.startsWith('LV')) {
    const parts = row.example.split('\n');
    return [
      [
        '0–10 min · Priprema',
        'Pregledaj početni sklop i izvorni program. Pokreni početni primjer te zapiši ulaz i izlaz.',
      ],
      ['10–30 min · P1', parts[0]],
      ['30–50 min · P2', parts[1]],
      ['50–75 min · P3', parts[2]],
      ['75–90 min · Predaja', row.proof + ' Uz svaki podzadatak spremi njegov program i opaženi rezultat.'],
    ];
  }
  return [
    [
      '0–10 min · Predviđanje',
      row.goal + ' Zapiši koju ćeš veličinu ili stanje pratiti te što očekuješ pri prvom pokretanju.',
    ],
    ['10–25 min · Vođeni primjer', row.example],
    ['25–50 min · Vlastiti pokus', row.change ?? row.proof],
    [
      '50–75 min · Samostalna provjera',
      row.probe ??
        'Ponovi pokus s novim ulazom ili rubnom vrijednošću iz zadatka. Zadrži ostale uvjete i provjeri vrijedi li tvoje objašnjenje.',
    ],
    ['75–90 min · Zaključak i predaja', row.proof],
  ];
}
export const starterFile = 'radni-list-izvor.txt';

// Stored projects from before the worksheet catalogue carry their original example tag.
export function previousStarter(tag: string) {
  const match = /^(?:basic|env|rtc|sd|optical|peripheral|avr|s3)-(.+)$/.exec(tag);
  const key = match ? 'example/' + match[1] : tag === 'radio-tx' ? 'radio' : 'core/' + tag;
  return Object.hasOwn(starterCodes, key) ? key : undefined;
}
