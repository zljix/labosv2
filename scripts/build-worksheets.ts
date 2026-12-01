import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { projects, targetLabels } from '../src/lessons/catalogProjects';
import { worksheets, starterCodes, worksheetFor } from '../src/radni-listovi/catalog';
import { worksheetWord } from '../src/radni-listovi/word';
const files: Record<string, Uint8Array> = {};
for (const [key, row] of Object.entries(worksheets)) {
  const group = key.startsWith('intro/')
    ? 'Uvod'
    : key.startsWith('lab/')
      ? 'URS'
      : key.startsWith('plc-r4/')
        ? 'PLC'
        : row.code.startsWith('OP')
          ? 'Izborni'
          : 'Zbirka';
  files[group + '/' + row.code + '.docx'] = worksheetWord(row);
}
const mapping = [['Projekt', 'Naziv projekta', 'Podržane izvedbe', 'Radni list', 'Naziv vježbe', 'Minute']];
for (const [key, code] of Object.entries(starterCodes)) {
  const project = projects.find((p) => p.key === key),
    row = worksheetFor(key);
  if (!project || !row || row.code !== code) throw Error('Neusklađen radni list za ' + key);
  mapping.push([
    key,
    project.title,
    project.targets.map((k) => targetLabels[k]).join(', '),
    code,
    row.title,
    '90',
  ]);
}
files['Pocetni_programi.csv'] = strToU8(
  '\ufeff' + mapping.map((r) => r.map((s) => '"' + s.replaceAll('"', '""') + '"').join(';')).join('\r\n'),
);
mkdirSync('public/pokusi', { recursive: true });
writeFileSync(
  'public/pokusi/Radni_listovi_90_min.zip',
  zipSync(files, { level: 6, mtime: new Date(2026, 0, 1) }),
);
