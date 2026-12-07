import { packingTrials, packingHeaders, packingCells, packingRows } from './packingWorksheet';
import {worksheetFor} from '../radni-listovi/catalog';
import { strToU8, zipSync } from 'fflate';
import { inputs, lamps, outputs } from './panel';
import type { Project } from './project';
import { replay, type Trace } from './runtime';
import { compile, ports, type Kind } from './program';
import { signalText } from './exercises';
import { planFor } from './lessonPlan';
import { diagnostics, exerciseById } from './course';

function parameters(kind: Kind, preset: number, message: string) {
  if (kind === 'TON' || kind === 'TOF') return ' · T = ' + preset + ' ms';
  if (kind === 'CTU') return ' · prag = ' + preset;
  if (kind === 'MSG') return ' · ' + message;
  return '';
}

const xml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function traceCsv(rows: Trace[]) {
  const head = ['Ciklus', 'ms', ...inputs, ...outputs, ...lamps, 'Broj', 'TDE', 'Kvar'];
  const quote = (v: unknown) => '"' + String(v).replaceAll('"', '""') + '"';
  return (
    '\ufeff' +
    [
      head,
      ...rows.map((r) => [
        r.cycle,
        r.ms,
        ...inputs.map((k) => +!!r.inputs[k]),
        ...outputs.map((k) => +!!r.outputs[k]),
        ...lamps.map((k) => +!!r.loads[k]),
        r.count,
        r.messages.join(' / '),
        r.fault,
      ]),
    ]
      .map((row) => row.map(quote).join(';'))
      .join('\r\n')
  );
}
function p(text: string, bold = false) {
  return (
    '<w:p><w:r>' +
    (bold ? '<w:rPr><w:b/></w:rPr>' : '') +
    '<w:t xml:space="preserve">' +
    xml(text) +
    '</w:t></w:r></w:p>'
  );
}
function table(rows: string[][]) {
  return (
    '<w:tbl><w:tblPr><w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((s) => '<w:' + s + ' w:val="single" w:sz="4" w:color="CAD6DA"/>')
      .join('') +
    '</w:tblBorders></w:tblPr>' +
    rows
      .map((r, i) => '<w:tr>' + r.map((s) => '<w:tc>' + p(s, i === 0) + '</w:tc>').join('') + '</w:tr>')
      .join('') +
    '</w:tbl>'
  );
}
async function diagramImage(drawing: SVGSVGElement) {
  const svg = drawing.cloneNode(true) as SVGSVGElement;
  const nodes = [drawing, ...drawing.querySelectorAll('*')],
    copies = [svg, ...svg.querySelectorAll('*')];
  for (let i = 0; i < nodes.length; i++) {
    const style = getComputedStyle(nodes[i]);
    for (const prop of [
      'stroke',
      'stroke-width',
      'fill',
      'font-size',
      'font-family',
      'font-weight',
      'text-anchor',
    ])
      copies[i].setAttribute(prop, style.getPropertyValue(prop));
  }
  const width = Number(svg.getAttribute('width')),
    height = Number(svg.getAttribute('height'));
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Split tall diagrams into readable pages rather than shrinking an entire large graph to one page.
    const pages: { bytes: Uint8Array; w: number; h: number }[] = [];
    const scale = Math.min(2, 1500 / width);
    const portion = Math.max(160, Math.floor(width * 1.2));
    for (let y = 0; y < height; y += portion) {
      const h = Math.min(portion, height - y);
      const c = document.createElement('canvas');
      c.width = Math.ceil(width * scale);
      c.height = Math.ceil(h * scale);
      const ctx = c.getContext('2d');
      if (!ctx) throw Error('Preglednik ne može izvesti sliku dijagrama.');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, y, width, h, 0, 0, c.width, c.height);
      const bytes = await new Promise<Blob>((resolve, reject) =>
        c.toBlob((b) => (b ? resolve(b) : reject(Error('Izvoz slike nije uspio.'))), 'image/png'),
      );
      const w = Math.min(5800000, width * 9525);
      pages.push({ bytes: new Uint8Array(await bytes.arrayBuffer()), w, h: Math.round((w * h) / width) });
    }
    return pages;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function imageTag(i: number, w: number, h: number) {
  return `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${i}" name="PLC dijagram ${i}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i}" name="Dijagram"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
function tableOfChanges(rows: Trace[]) {
  const bit = (v: boolean) => (v ? '1' : '0');
  let last = '';
  const changes = rows.filter((r, i) => {
    const key = JSON.stringify([r.inputs, r.outputs, r.loads, r.count, r.messages, r.fault]);
    const take = key !== last || i === rows.length - 1;
    last = key;
    return take;
  });
  return table([
    ['Ciklus', 'ms', 'I1–I8', 'Q1–Q4', 'H1–H3/BZ', 'Broj i TDE'],
    ...changes.map((r) => [
      String(r.cycle),
      String(r.ms),
      inputs.map((k) => bit(r.inputs[k])).join(''),
      outputs.map((k) => bit(r.outputs[k])).join(''),
      lamps.map((k) => bit(r.loads[k])).join(''),
      [r.count, ...r.messages, r.fault].filter((v) => v !== '').join(' '),
    ]),
  ]);
}
export async function evidenceDocx(project: Project, rows: Trace[], drawing: SVGSVGElement) {
  const lesson = exerciseById(project.exercise)!;
  const fault = diagnostics[project.exercise];
  const plan = planFor(project.exercise);
  const images = await diagramImage(drawing);
  const format = 'http://schemas.openxmlformats.org/';
  const rels = format + 'package/2006/relationships',
    rel = format + 'officeDocument/2006/relationships';
  const pack: Record<string, Uint8Array> = {};
  const put = (file: string, data: string) => {
    pack[file] = strToU8(data);
  };
  put(
    '[Content_Types].xml',
    `<Types xmlns="${format}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  put(
    '_rels/.rels',
    `<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  put(
    'word/_rels/document.xml.rels',
    `<Relationships xmlns="${rels}">${images.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/image" Target="media/diagram' + (i + 1) + '.png"/>').join('')}</Relationships>`,
  );
  images.forEach((img, i) => {
    pack['word/media/diagram' + (i + 1) + '.png'] = img.bytes;
  });
  const descriptions =
    project.language === 'LAD'
      ? project.program.lad.map(
          (r) =>
            r.id +
            '   ' +
            r.groups.map((g) => '(' + g.map(signalText).join(' OR ') + ')').join(' AND ') +
            ' → ' +
            r.action +
            ' ' +
            (r.action === 'MSG' ? 'TDE' : r.target) +
            (r.action === 'CTU' || r.action === 'RS' ? ' · R = ' + signalText(r.reset) : '') +
            parameters(r.action, r.preset, r.message),
        )
      : project.program.fbd.map(
          (b) =>
            b.id +
            '   ' +
            b.kind +
            ' ' +
            (['IN', 'OUT'].includes(b.kind) ? b.tag : '') +
            '   ' +
            b.inputs.map((v, i) => ports[b.kind][i] + ' ← ' + (v ?? 'nespojen')).join('   ') +
            parameters(b.kind, b.preset, b.message),
        );
  const body = [
    p(lesson.id + ' · ' + lesson.title, true),
    p('Vježba ' + plan.number + ' · ' + plan.minutes + ' min (2 × 45 min) · PLC-700 R4 · ' + project.language),
    p('Učenik/ca _____________________    Razred ______    Datum __________'),
    p('Zadatak', true),
    p(lesson.task),
    p('Dokaz za predaju',true),p(worksheetFor('plc-r4/'+project.exercise)!.proof),
    ...plan.parts.flatMap((part) => [
      p(part.label + ' · ' + part.title + ' · ' + part.minutes + ' min', true),
      p(part.evidence),
      p('Moja opažanja ________________________________________________________'),
    ]),
    p('Spojni vodovi', true),
    table([['Od', 'Do'], ...project.wires]),
    p('Moj dijagram', true),
    ...images.map((img, i) => imageTag(i + 1, img.w, img.h)),
    ...descriptions.map((s) => p(s)),
    p('Vremenski trag · promjene stanja', true),
    tableOfChanges(rows),
    ...Object.entries(project.series ?? {}).flatMap(([kind, events]) => [
      p(kind === 'normal' ? 'Uredna serija' : 'Prekinuta serija', true),
      tableOfChanges(replay(compile(project.program, project.language), project.wires, events).trace),
    ]),
    ...(project.packing ? [
      p('Radionica pakiranja · ciklus od 10 ms · PV = 3',true),
      p('Početno predviđanje · '+project.packing.prediction),
      ...packingTrials.flatMap(trial=>{
        const connected = project.packing!.runs[trial];
        if (connected === undefined) return [];
        return [p('Profil '+trial+' · vod do pogona '+(connected?'spojen':'otvoren'),true),
          table([packingHeaders,...packingRows(trial,connected).map(packingCells)])];
      }), p('Odabrani ciklus · '+project.packing.trial+' · '+project.packing.cycle*10+' ms'),
      p('Zaključak · '+project.packing.conclusion),
    ] : []),
    p('Dijagnostika', true),
    p(fault.task),
    p(
      fault.output +
        ' = ' +
        (project.prediction.output || '___') +
        ', ' +
        fault.load +
        ' = ' +
        (project.prediction.lamp || '___') +
        '. Odabrana priključnica ' +
        (project.prediction.terminal || '________') +
        '.',
    ),
    p('Samostalna izmjena', true),
    p(fault.change),
    p('Objasni opaženi rezultat i svoju izmjenu programa.'),
    p('_______________________________________________________________'),
  ].join('');
  put(
    'word/document.xml',
    `<w:document xmlns:w="${format}wordprocessingml/2006/main" xmlns:wp="${format}drawingml/2006/wordprocessingDrawing" xmlns:a="${format}drawingml/2006/main" xmlns:pic="${format}drawingml/2006/picture" xmlns:r="${rel}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000"/></w:sectPr></w:body></w:document>`,
  );
  return zipSync(pack, { level: 6 });
}
