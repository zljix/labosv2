import {temperaturePlotImage,temperatureRow,recordedTemperature} from './temperatureSamples';
import {benchSpec} from '../putanje/stationWorksheet';
import {fourthLesson} from '../putanje/plan';
import {isStation} from '../dvosati/guide';
import {lightRun, restTrace, stationAssess} from '../dvosati/station';
import { replayTrials, assessHumidity } from './humidity';
import { criteriaFor } from './rubrics.js';
import { lightTiming, lightResponse, sameLightStimuli } from './lightTiming';
import { zipSync, strToU8 } from 'fflate';
import { pathNames, type Unit } from './catalog';
import type { Draft } from './drafts';
const esc = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function report(d: Draft, u: Unit) {
  const physical=fourthLesson(d.path,d.unit)?.kind==='postaja';
  const lines = [
    pathNames[d.path] + ' · 4. razred',
    u.id + ' · ' + u.title,
    'Ishodi ' + u.outcomes,
    'Zadatak',
    u.task,
    'Dokaz rada',
    u.proof,
    ...(d.previousSubmission ? ['Nastavak iz školske predaje broj ' + d.previousSubmission] : []),
    'Zaključak učenika',
    d.note || '—',
    'Lokalna samoprovjera',
    ...d.checks.map(
      (v) => (v.pass ? '✓ ' : '✗ ') + v.label + ' | očekivano ' + v.expected + ' | opaženo ' + v.actual,
    ),
    ...(physical?[benchSpec(d.unit)!.point+' ('+benchSpec(d.unit)!.unit+')',benchSpec(d.unit)!.first+' / '+benchSpec(d.unit)!.second,...(d.bench?.rows??[]).map(r=>r.label+' · '+r.first+' / '+r.second+(r.observation?' · '+r.observation:'')),benchSpec(d.unit)!.calculation+' · '+(d.bench?.result||'—'),'Prilozi praktičnog rada',...(d.attachments??[]).map(f=>(f.role??'Prilog')+' · '+f.name)]:isStation(u.id) && d.station ? [
      'Dnevnik izvedenih pokusa',
      ...restTrace(d.station.ops).map(r=>JSON.stringify(r.o)+' → HTTP '+r.status+' · '+r.id+' · broj zapisa '+r.count+(r.sample?' · '+JSON.stringify(r.sample):'')),
      ...d.station.ops.flatMap(o=>{if(o.kind!=='light')return [];const r=lightRun(o);return [
        'Poluširina '+o.width+' lx · razmak '+o.interval+' ms · predviđeno '+o.predicted+' · izmjereno '+r.switches+' · kašnjenje '+(r.delay===null?'bez odziva':r.delay+' ms'),
        ...r.frames.map(f=>f.input.vrijeme+' ms · '+f.input.lux+' lx · '+(f.output.relej?'uključeno':'isključeno'))];}),
      'Odgovor učenika · '+d.station.answer,...stationAssess(u.id,d.station).map((v,i)=>criteriaFor(u.id)[i].description+' · '+(v.pass?criteriaFor(u.id)[i].maxPoints:0)+' b.')
    ] : u.id === 'Z5.3' ? [
      '90 min · dnevnik zahtjeva',
      ...replayTrials(d.trials ?? []).map((r,i) => (i+1) + '. ' + r.method + ' ' + r.value +
        (r.method === 'POST' ? ' %' : ' (ID)') + ' · predviđanje ' + r.predictedStatus + ' / ' + r.predictedCount +
        ' · HTTP ' + r.status + ' · broj zapisa ' + r.before + ' → ' + r.count +
        (r.id === undefined ? '' : ' · ID ' + r.id + ', vlaga ' + r.humidity + ' %')),
      ...assessHumidity(d.trials ?? [],d.interpretation).map((r,i) => criteriaFor(u.id)[i].description + ' · ' +
        (r.pass ? criteriaFor(u.id)[i].maxPoints : 0) + ' b. · ' + r.explanation),
    ] : (['A', 'B'] as const).flatMap((slot) => {
      const e = d.experiments?.[slot];
      if (!e) return ['Pokus ' + slot + ' · nije zabilježen'];
      return [
        'Pokus ' + slot,
        ...(e.kind === 'koraci'
          ? [JSON.stringify(e.inputs), ...e.source.split('\n')]
          : [
              e.request.metoda + ' ' + e.request.putanja + ' ' + e.request.tekst,
              ...(e.response ? ['Odgovor ' + e.response.status + ' · ' + JSON.stringify(e.response.tijelo ?? null)] : []),
              ...[e.model, e.api, e.orm].flatMap((source) => source.split('\n')),
            ]),
      ];
    })),
    ...(physical||d.unit==='Z5.3'||isStation(d.unit) ? [] : ['Trag sadašnjeg pokusa',
    ...d.frames.map((f) => JSON.stringify(f.input) + ' → ' + JSON.stringify(f.output)),
    'Trag za usporedbu',
    ...d.baseline.map((f) => JSON.stringify(f.input) + ' → ' + JSON.stringify(f.output)),
    ...(d.unit === 'U9' ? [
      ...([['Prethodni pokus', d.baseline], ['Trenutačni pokus', d.frames]] as const).flatMap(([label, frames]) => {
        const measured = lightTiming(frames);
        if (!measured || !frames.length) return [label + ' · nema mjerenja odziva'];
        return [label + ' · broj preklapanja: ' + measured.switches,
          ...measured.events.map(e => (e.on ? 'Uključi' : 'Isključi') + ' · ulaz ' + e.inputMs + ' ms · relej ' +
            (e.outputMs === undefined ? '—' : e.outputMs + ' ms') + ' · ' + lightResponse(e))];
      }),
      sameLightStimuli(d.baseline,d.frames) ? 'Podražaji i vremena oba pokusa su isti.' : 'Usporedba zahtijeva isti niz podražaja.',
    ] : []),
    'Dokazi sheme i sadržaja baze',
    ...(d.evidence ?? []).flatMap((v) => v.split('\n')),
    ...(d.clientLabels ? ['Prikaz klijenta', ...Object.values(d.clientLabels)] : []),
    'HTTP zahtjevi i odgovori',
    ...d.logs.map(
      (l) =>
        l.request.metoda +
        ' ' +
        l.request.putanja +
        ' ' +
        l.request.tekst +
        ' → ' +
        l.response.status +
        ' ' +
        JSON.stringify(l.response.tijelo ?? null),
    ),
    ]),
    ...[d.source, d.model, d.api, d.orm].filter(Boolean).flatMap((s) => ['Izvor programa', ...s.split('\n')]),
  ];
  if (['U8', 'U9'].includes(u.id)) lines.push('Provjera na školskoj postaji',
    'Sklop i korišteni ulaz / izlaz: ____________________',
    'Zadani podražaj, očekivani i izmjereni odziv: ____________________',
    'Opažanje učenika i potvrda nastavnika: ____________________');
  if (d.unit === 'Z2.2' && (d.prediction || d.frames.length || d.baseline.length || d.experiments?.A || d.experiments?.B)) {
    const images: Uint8Array[] = [];
    let body = wordParagraphs([u.id + ' · ' + u.title, pathNames[d.path], u.task, 'Predviđanje prije pokusa', d.prediction || '—', 'Opažanja i zaključak', d.note || '—']);
    const traces = (['A','B'] as const).map(slot => ({
      label: 'Spremljeni pokus ' + slot, rows: recordedTemperature(d, slot),
      missing: d.experiments?.[slot] ? 'Stariji zapis sadrži ulaze i program bez pripadajućeg grafa.' : 'Pokus još nije zabilježen.'
    }));
    if (!d.experiments?.A && !d.experiments?.B && d.frames.length)
      traces.push({label:'Radni trag', rows:d.frames, missing:''});
    for (const {label, rows, missing} of traces) {
      if (!rows.length) { body += wordParagraphs([label, missing]); continue; }
      const table = [['Vrijeme (ms)','Očitanje (°C)','Odluka','Razlog'], ...rows.map(temperatureRow)];
      body += wordParagraphs([label]) + '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr>' +
        '<w:tblGrid>' + '<w:gridCol w:w="2250"/>'.repeat(4) + '</w:tblGrid>' +
        table.map((r,i) => '<w:tr>' + r.map(cell => '<w:tc><w:tcPr><w:tcW w:w="2250" w:type="dxa"/>' +
          (i === 0 ? '<w:shd w:fill="E4F0EF"/>' : '') + '</w:tcPr>' + wordParagraphs([cell]) + '</w:tc>').join('') + '</w:tr>').join('') +
        '</w:tbl>';
      if (typeof document !== 'undefined') {
        images.push(temperaturePlotImage(rows));
        body += wordImage(images.length);
      }
    }
    const records = (['A','B'] as const).flatMap(slot => {
      const trial = d.experiments?.[slot];
      return trial?.kind === 'koraci' ? ['Pokus '+slot, JSON.stringify(trial.inputs), ...trial.source.split('\n')] : ['Pokus '+slot+' · nije zabilježen'];
    });
    return wordDocument(body + wordParagraphs([...records, 'Lokalna samoprovjera',
      ...d.checks.map(c => c.label + ' · ' + (c.pass ? 'prolazi' : 'doradi')), 'Predani program', ...d.source.split('\n')]), images);
  }
  return wordLines(lines);
}
export function wordLines(lines:string[]){
  return wordDocument(wordParagraphs(lines));
}
function wordParagraphs(lines:string[]){
  return lines
          .map(
            (s) =>
              '<w:p><w:r><w:t xml:space="preserve">' +
              esc(s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')) +
              '</w:t></w:r></w:p>',
          )
          .join('');
}
export function wordDocument(body:string, images:Uint8Array[] = []){
  const xml = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
  const media:Record<string,Uint8Array> = {};
  if (images.length) {
    const rels = images.map((bytes, i) => {
      const file = 'media/slika-' + (i + 1) + '.png';
      media['word/' + file] = bytes;
      return '<Relationship Id="img' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + file + '"/>';
    });
    media['word/_rels/document.xml.rels'] = xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>');
  }
  return zipSync({
    ...media,
    '[Content_Types].xml': xml(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + (images.length ? '<Default Extension="png" ContentType="image/png"/>' : '') + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': xml(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': xml(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        body +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>',
    ),
  }, {mtime:new Date(2000,0,1)});
}

export function wordImage(id:number) {
  return `<w:p><w:r><w:drawing>
      <wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
        <wp:extent cx="4389120" cy="2194560"/><wp:docPr id="${id}" name="Slika ${id}"/>
        <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
            <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:nvPicPr><pic:cNvPr id="${id}" name="Crtež ${id}"/><pic:cNvPicPr/></pic:nvPicPr>
              <pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="img${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
              <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="4389120" cy="2194560"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
            </pic:pic>
          </a:graphicData>
        </a:graphic>
      </wp:inline></w:drawing></w:r></w:p>`;
}
