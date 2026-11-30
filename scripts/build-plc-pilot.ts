import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { planFor } from '../src/plc/lessonPlan';
import { protocols, runPilot, type PilotId } from '../src/plc/pilot';
import type { Language } from '../src/plc/program';
import { packingTransfer, siemensHelp, simulatorSetup, softComfort } from '../src/plc/softComfort';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const ns = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const txt = (s: string) => '<w:r><w:t xml:space="preserve">' + esc(s) + '</w:t></w:r>';
const para = (s: string, style = 'Normal') =>
  '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' + txt(s) + '</w:p>';
const link = (id: string, label: string) =>
  '<w:p><w:pPr><w:pStyle w:val="Note"/></w:pPr><w:hyperlink r:id="' +
  id +
  '"><w:r><w:rPr><w:u w:val="single"/><w:color w:val="145D70"/></w:rPr><w:t>' +
  esc(label) +
  '</w:t></w:r></w:hyperlink></w:p>';
const br =
  '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>';
const wordTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';

function table(headers: string[], rows: string[][], widths: number[], form = false) {
  const cols = widths.map((n) => '<w:gridCol w:w="' + n + '"/>').join('');
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((k) => '<w:' + k + ' w:val="single" w:sz="5" w:color="D9D9D9"/>')
    .join('');
  const margins = ['top', 'bottom', 'left', 'right']
    .map((k) => '<w:' + k + ' w:w="' + (k === 'top' || k === 'bottom' ? 40 : 90) + '" w:type="dxa"/>')
    .join('');
  const body = [headers, ...rows]
    .map((row, i) => {
      const props =
        '<w:trPr><w:cantSplit/>' +
        (i === 0 ? '<w:tblHeader/>' : '<w:trHeight w:val="' + (form ? 800 : 485) + '" w:hRule="atLeast"/>') +
        '</w:trPr>';
      const cells = row
        .map((s, col) => {
          const color = i === 0 ? '254958' : i % 2 ? 'FFFFFF' : 'F2F6F7';
          return (
            '<w:tc><w:tcPr><w:tcW w:w="' +
            widths[col] +
            '" w:type="dxa"/><w:shd w:fill="' +
            color +
            '"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="' +
            (col === 0 ? 'left' : 'center') +
            '"/></w:pPr><w:r><w:rPr>' +
            (i === 0 ? '<w:b/><w:color w:val="FFFFFF"/>' : '') +
            '<w:sz w:val="19"/></w:rPr><w:t xml:space="preserve">' +
            esc(s) +
            '</w:t></w:r></w:p></w:tc>'
          );
        })
        .join('');
      return '<w:tr>' + props + cells + '</w:tr>';
    })
    .join('');
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="' +
    widths.reduce((a, b) => a + b, 0) +
    '" w:type="dxa"/><w:tblBorders>' +
    borders +
    '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>' +
    margins +
    '</w:tblCellMar></w:tblPr><w:tblGrid>' +
    cols +
    '</w:tblGrid>' +
    body +
    '</w:tbl>'
  );
}
function styles() {
  const defs: [string, string, number, number, number, boolean][] = [
    ['Normal', 'Normal', 21, 0, 85, false],
    ['Title', 'Title', 36, 40, 110, true],
    ['Heading1', 'Heading 1', 31, 40, 100, true],
    ['Heading2', 'Heading 2', 22, 120, 52, true],
    ['Meta', 'Podaci o pokusu', 18, 0, 60, true],
    ['Note', 'Uputa za zapis', 19, 55, 70, false],
  ];
  return (
    ns +
    '<w:styles xmlns:w="' +
    w +
    '">' +
    defs
      .map(
        ([id, name, sz, before, after, bold]) =>
          '<w:style w:type="paragraph" w:styleId="' +
          id +
          '"' +
          (id === 'Normal' ? ' w:default="1"' : '') +
          '><w:name w:val="' +
          name +
          '"/>' +
          (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>') +
          '<w:pPr><w:spacing w:before="' +
          before +
          '" w:after="' +
          after +
          '" w:line="245" w:lineRule="auto"/>' +
          (id === 'Title' || id.startsWith('Heading') ? '<w:keepNext/>' : '') +
          '</w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:color w:val="000000"/><w:sz w:val="' +
          sz +
          '"/><w:lang w:val="hr-HR"/>' +
          (bold ? '<w:b/>' : '') +
          '</w:rPr></w:style>',
      )
      .join('') +
    '</w:styles>'
  );
}
function practical(language: Language) {
  return [
    para('Pojedinačna praktična provjera na postaji P01', 'Heading1'),
    para(
      'Ishod L4 čeka praktičnu provjeru. Nastavnik prati pojedinačnu demonstraciju i upisuje opažanja za ovog učenika.',
    ),
    para('Učenik/ca ___________________________    Razred __________    Datum ______________'),
    para('Postaja ________________________    Oznaka projekta ____________________________'),
    para('Programski jezik ' + language + '     LOGO!Soft Comfort verzija ________________________'),
    para('Računalo ili mobitel __________________    Preglednik i verzija ____________________'),
    para('Demonstracija učenika', 'Heading2'),
    table(
      ['Što učenik pokazuje', 'Opažanje nastavnika', 'Ishod ili potrebna dopuna'],
      [
        ['Pokazuje ulaz, izlaz i povrat te na crtežu pronalazi njihove stezaljke.', '', ''],
        ['Na pripremljenoj postaji spaja dodijeljeni pokus prema svojoj tablici.', '', ''],
        ['Otvara projekt u zadanom jeziku, pokazuje prijenos i pokreće program na postaji.', '', ''],
        ['Demonstrira rad, odziv na dogovoreni prekid i ponovno pokretanje.', '', ''],
        ['Uspoređuje očitanja i objašnjava jednu razliku ili razlog podudaranja.', '', ''],
      ],
      [4000, 2950, 2950],
      true,
    ),
    para('Zaključak nastavnika', 'Heading2'),
    para('Status L4 nakon demonstracije _________________________________________________'),
    para('Dogovorena dopuna i datum ponovne provjere ____________________________________'),
    para('Nastavnik/ca _________________________________    Potpis _______________________'),
    para('Prihvat izdanja', 'Heading2'),
    para(
      'Nakon usporedbe obaju jezika zabilježi odluku o uporabi izdanja i eventualnom prijenosu na glavni Labos.',
    ),
    para('Odluka i datum ______________________________________________________________'),
  ].join('');
}
function worksheet(language: Language) {
  const pageHeader = (number: number) =>
    para('Labosv2 ' + version + '     PLC-700 R4     ' + language + '     ' + number + ' / 7', 'Meta');
  const parts = protocols.map((p, idx) => {
    const sections = runPilot(p, language);
    const plan = planFor(p.id);
    const heading = p.id + ' ' + p.title.replace('START–STOP', 'START i STOP') + ' · ' + plan.minutes + ' min';
    const start = [pageHeader(idx + 1)];
    if (idx === 0)
      start.push(
        para('Usporedni zapisnik za PLC panel R4', 'Title'),
        para(
          'Prema uputama na stranicama 6 i 7 izradi četiri ogledna programa. U prazne stupce upiši stvarna očitanja iz LOGO!Soft Comforta i s postaje P01. Za nedostupan signal upiši crticu. Svaki slijed započni iz početnog stanja.',
        ),
        para('Učenik/ca ili oznaka pokusa _______________________    Datum ____________________'),
      );
    start.push(para(heading, 'Heading1'), para(p.purpose), para(p.readout, 'Note'));
    start.push(link('web' + idx, 'Otvori ogledni spoj i dijagram u Labosu'));
    start.push(para('Redoslijed signala     ' + p.signals.join(' · '), 'Meta'));
    for (const section of sections) {
      if (section.rows.some((row) => !row.matches))
        throw Error('Odstupanje oglednog pokusa ' + p.id + ' ' + language + ' ' + section.title);
      start.push(
        para(section.title, 'Heading2'),
        table(
          ['Radnja', 'Labos ms', 'Očekivano', 'Labos ' + language, 'Soft Comfort', 'Postaja P01'],
          section.rows.map((row) => [
            row.action,
            String(row.ms),
            row.expected.join(' '),
            row.values.join(' '),
            '',
            '',
          ]),
          [3110, 820, 1100, 1150, 1850, 1870],
        ),
      );
    }
    start.push(para(p.observation, 'Note'));
    if (p.id === 'PLC04')
      start.push(
        para(
          'TON     Soft Comfort ______ s     P01 ______ s        TOF     Soft Comfort ______ s     P01 ______ s',
          'Note',
        ),
      );
    start.push(
      para('Opažanje ili odstupanje _____________________________________________________', 'Note'),
      para('__________________________________________________________________________', 'Note'),
    );
    return start.join('');
  });
  parts.push(pageHeader(5) + practical(language));
  const guide = (id: PilotId) => {
    const recipe = softComfort[id];
    const name = protocols.find((p) => p.id === id)!.title;
    return [
      para(id + ' ' + name, 'Heading2'),
      para(recipe.inputs),
      ...recipe[language].map((line, i) => para(i + 1 + '. ' + line)),
    ].join('');
  };
  parts.push(
    [
      pageHeader(6),
      para('Izrada programa u LOGO!Soft Comfortu', 'Heading1'),
      para(simulatorSetup(language)),
      ...protocols.slice(0, 3).map((p) => guide(p.id) + para(softComfort[p.id].check, 'Note')),
      link('siemens', 'Siemensov priručnik za LOGO!Soft Comfort 8.4'),
    ].join(''),
  );
  parts.push(
    [
      pageHeader(7),
      para('Izrada programa za pakiranje', 'Heading1'),
      guide('PLC10'),
      para('Brojilo, memorija i TDE', 'Heading2'),
      ...packingTransfer.map((s) => para(s)),
      para('Očitanja za zapisnik', 'Heading2'),
      para(softComfort.PLC10.check),
      link('web3', 'Otvori ogledni program PLC10 i tablicu spojeva'),
      link('siemens', 'Priručnik LOGO!Soft Comfort 8.4 · digitalni markeri, brojilo i poruke'),
    ].join(''),
  );
  const files: Record<string, Uint8Array> = {};
  const put = (name: string, s: string) => {
    files[name] = strToU8(s);
  };
  put(
    '[Content_Types].xml',
    ns +
      '<Types xmlns="' +
      wordTypes +
      '"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
  );
  put(
    '_rels/.rels',
    ns +
      '<Relationships xmlns="' +
      pkg +
      '"><Relationship Id="document" Type="' +
      rel +
      '/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const links = protocols
    .map(
      (p, idx) =>
        '<Relationship Id="web' +
        idx +
        '" Type="' +
        rel +
        '/hyperlink" Target="https://zljix.github.io/labosv2/?plc=' +
        p.id +
        '&amp;jezik=' +
        language +
        '&amp;pilot=1" TargetMode="External"/>',
    )
    .join('');
  put(
    'word/_rels/document.xml.rels',
    ns +
      '<Relationships xmlns="' +
      pkg +
      '"><Relationship Id="styles" Type="' +
      rel +
      '/styles" Target="styles.xml"/>' +
      links +
      '<Relationship Id="siemens" Type="' +
      rel +
      '/hyperlink" Target="' +
      esc(siemensHelp) +
      '" TargetMode="External"/>' +
      '</Relationships>',
  );
  put('word/styles.xml', styles());
  put(
    'word/document.xml',
    ns +
      '<w:document xmlns:w="' +
      w +
      '" xmlns:r="' +
      rel +
      '"><w:body>' +
      parts.join(br) +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="810" w:bottom="740" w:left="1000" w:right="1000"/></w:sectPr></w:body></w:document>',
  );
  return zipSync(files, { level: 6, mtime: new Date(2000, 0, 1) });
}
const folder = 'public/pokusi/plc-r4';
mkdirSync(folder, { recursive: true });
for (const lang of ['LAD', 'FBD'] as const)
  writeFileSync(folder + '/Zapisnik_PLC_R4_' + lang + '.docx', worksheet(lang));
