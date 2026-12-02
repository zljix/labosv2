import { wordDocument, wordImage } from '../grade4/report';
import { stages, type Worksheet } from './catalog';
function xml(text: string) {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
function para(text: string, heading = false) {
  return (
    '<w:p><w:pPr>' +
    (heading ? '<w:keepNext/>' : '') +
    '<w:spacing w:after="75"/></w:pPr><w:r><w:rPr>' +
    (heading ? '<w:b/><w:color w:val="174E58"/>' : '') +
    '<w:sz w:val="' +
    (heading ? '25' : '22') +
    '"/></w:rPr><w:t xml:space="preserve">' +
    xml(text) +
    '</w:t></w:r></w:p>'
  );
}
function measurements() {
  const columns = ['Uvjet ili ulaz', 'Očekivani rezultat', 'Opaženo s jedinicom'];
  const grid = columns.map(() => '<w:gridCol w:w="2900"/>').join('');
  return (
    '<w:tbl><w:tblPr><w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((k) => '<w:' + k + ' w:val="single" w:sz="5" w:color="ABC5C7"/>')
      .join('') +
    '</w:tblBorders></w:tblPr><w:tblGrid>' +
    grid +
    '</w:tblGrid>' +
    [columns, ...Array.from({ length: 5 }, () => ['', '', ''])]
      .map(
        (row, i) =>
          '<w:tr><w:trPr><w:trHeight w:val="390"/></w:trPr>' +
          row
            .map(
              (value) =>
                '<w:tc><w:tcPr><w:tcW w:w="2900" w:type="dxa"/>' +
                (i === 0 ? '<w:shd w:fill="E4F0EF"/>' : '') +
                '</w:tcPr>' +
                para(value) +
                '</w:tc>',
            )
            .join('') +
          '</w:tr>',
      )
      .join('') +
    '</w:tbl>'
  );
}
export function worksheetWord(row: Worksheet, answers: string[] = [], source?: string, images: {label:string; bytes:Uint8Array}[] = []) {
  const blocks = [
    para(row.code + ' · ' + row.title, true),
    para('Radni list · 90 min' + (source ? ' · ' + source : '')),
    para('Ime i prezime ____________________    Razred ________    Datum __________'),
  ];
  if (row.code.startsWith('PLC')) blocks.push(para('Dokaz za predaju', true), para(row.proof));
  for (const [heading, task] of stages(row)) {
    blocks.push(para(heading, true), para(task));
    if (row.code.startsWith('LV') && /· P[123]$/.test(heading))
      blocks.push(para('Cijeli program ove inačice i rezultat pokusa:'), para(''));
  }
  blocks.push(
    para('Zapis mjerenja i opažanja', true),
    measurements(),
    para('Zaključak potkrijepljen mjerenjem'),
    para(''),
  );
  for (const a of answers) blocks.push(...a.split('\n').map((line) => para(line)));
  images.forEach(({label}, i) => {
    const id = i + 1;
    blocks.push(para(label, true), wordImage(id));
  });
  return wordDocument(blocks.join(''), images.map(i => i.bytes));
}
