import {bookReport} from './iot/book';
import {isWorkshop} from './iot/definitions';
import {exportWork,emptyWork} from './iot/work';
import {precheckRows,touchHeadings} from './voicePrecheck';
import {doorNotes,doorTables} from './doorTimer';
import { classroomEvidence, lightTraceHeadings, resultText, traceCells } from '../dvosati/classroomLight';
import {isMicroLesson,microNotes,microTables} from './microComparison';
import {lightHeaders,lightComparison} from '../dvosati/LightComparison';
import {planRows} from './usPracticum';
import {observationLabel} from './experiments';
import {lessonEvidence,sketchText} from './lessonEvidence';
import {isRestStation,exchange,exchangeSummary,restColumns} from '../dvosati/restEvidence';
import {isVoiceLesson} from './voiceLesson';
import {compareThresholds,isTemperatureGraphLesson,isTemperatureLesson,peakDescription,temperaturePlotImage,temperatureRow,recordedTemperature} from './temperatureSamples';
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
function touchSketch(right:number) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,960,480);
  ctx.translate(48,48);
  ctx.scale(1.6,1.6);
  ctx.fillStyle = '#edf4f5';
  ctx.fillRect(0,0,320,240);
  ctx.strokeStyle = '#163f46';
  ctx.strokeRect(0,0,320,240);
  ctx.fillStyle = '#aadcd4';
  ctx.fillRect(70,65,right-69,101);
  ctx.strokeRect(70,65,right-69,101);
  ctx.fillStyle = '#163f46';
  ctx.font = '15px sans-serif';
  ctx.fillText('x = 0',0,-8);
  ctx.fillText('319',290,-8);
  ctx.fillText('0',-15,12);
  ctx.fillText('239',-29,240);
  ctx.fillText('Predviđena zona',342,77);
  ctx.fillText('x = 70 … '+right,342,112);
  ctx.fillText('y = 65 … 165',342,143);
  return Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c=>c.charCodeAt(0));
}
import {isExtension,extensionConfig,runExtension} from './extensionScenarios';
import {newExtensionWork,traceSlots,traceSlotTitle} from './extensionWork';
import {isPlanPilot,pilotExport} from './planPilots';
import {p1WordRows} from './p1Workshop';
import {auditCells, auditHeadings, auditMetrics, auditRows, lockProbes, recheckRoot} from './lockAudit';

export function report(d: Draft, u: Unit) {
  function withBook(body:string,images?:Uint8Array[]) {return wordDocument(body+wordParagraphs(bookReport(d)),images);}
  if(isWorkshop(d.unit)) return withBook(wordParagraphs([u.id+' · '+u.title,pathNames[d.path],...exportWork(d.unit,d.iotWork??emptyWork(d.unit)),'Zaključak učenika',d.note || '—']));
  if(isPlanPilot(d.unit))
    return withBook(wordParagraphs([u.id+' · '+u.title,pathNames[d.path],...pilotExport(d),'Zaključak učenika',d.note || '—']));
  if(isExtension(d.unit)) {
    const work=d.traceWorksheet ?? newExtensionWork(d.unit,d.path), config=extensionConfig(d.unit,d.path);
    let body=wordParagraphs([u.id+' · '+u.title,pathNames[d.path],u.task,'Predviđanje',work.prediction || '—']);
    if (d.unit==='Z3.5' && d.path==='us2' && work.precheck) {
      const pre=work.precheck;
      body+=wordParagraphs(['Predprovjera zaslona i senzora T1','Izlaz slike upravljača → '+(pre.display||'nespojeno'),
        'Izlaz koordinata dodira → '+(pre.touch||'nespojeno')]);
      if (pre.touches.length) body+=wordTable([touchHeadings,...precheckRows(pre)]);
      if (pre.t1Notes) body+=wordParagraphs(pre.t1Notes.split('\n'));
      if (pre.interpretation) body+=wordParagraphs(['Moje tumačenje grafa T1',pre.interpretation]);
    }
    for (const slot of traceSlots) {
      body+=wordParagraphs([traceSlotTitle[slot]]);
      const saved=work.captures[slot];
      if (!saved) {body+=wordParagraphs(['Čeka izvođenje.']);continue;}
      body+=wordParagraphs(config.settings.filter(f=>!f.slots||f.slots.includes(slot)).map(f=>f.label+' · '+saved[f.key]));
      const {columns,rows}=runExtension(d.unit,slot,saved,d.path);
      body+=wordTable([['Redak',...columns],...rows.map((r,i)=>[String(i+1)+(work.selected[slot]===i?' ✓':''),...r])]);
    }
    return withBook(body+wordParagraphs([config.questions[0],work.one||'—',config.questions[1],work.two||'—',
      config.compareQuestion,work.comparison||'—','Zaključak učenika',d.note||'—']));
  }
  const physical=fourthLesson(d.path,d.unit)?.kind==='postaja';
  if(isRestStation(d.unit) && d.station){
    const rows=restTrace(d.station.ops);
    let body=wordParagraphs([u.id+' · '+u.title,pathNames[d.path],'Ishodi '+u.outcomes,u.task,u.proof,
      'Predviđanje prije prvog slanja',d.prediction||'—','Dnevnik izvedenih pokusa']);
    if(rows.length)body+=wordTable([restColumns,...rows.map(exchangeSummary)]);
    for(const [i,row] of rows.entries()){
      const message=exchange(row);
      body+=wordParagraphs(['Razmjena '+(i+1)+' · '+message.request,
        message.body?'Tijelo zahtjeva · '+JSON.stringify(message.body):'GET bez tijela zahtjeva.',
        'HTTP '+row.status+' · '+JSON.stringify(message.response)]);
    }
    const checks=stationAssess(d.unit,d.station);
    return withBook(body+wordParagraphs(['Samostalna provjera',d.station.answer||'—',
      ...criteriaFor(d.unit).map((c,i)=>c.description+' · '+(checks[i].pass?c.maxPoints:0)+' b.'),
      'Opažanja i zaključak',d.note||'—']));
  }
  if(/^U9\.[123]$/.test(d.unit) && d.station){
    const traces=d.station.ops.flatMap(o=>o.kind==='light'?[lightRun(o)]:[]);
    let body=wordParagraphs([u.id+' · '+u.title,pathNames[d.path],u.task,u.proof,'Predviđanje prije pokusa',d.prediction||'—','Dnevnik izvedenih pokusa']);
    if(traces.length)body+=wordTable([lightHeaders,...lightComparison(d.station)]);
    for(const [i,t] of traces.entries())body+=wordParagraphs(['Pokus '+(i+1)])+wordTable([['Vrijeme (ms)','Osvijetljenost (lx)','Relej'],...t.frames.map(f=>[String(f.input.vrijeme),String(f.input.lux),f.output.relej?'uključen':'isključen'])]);
    const workshop = d.station.classroom;
    if (workshop) {
      body += wordParagraphs(['Radionica · Rasvjeta pri ulasku u učionicu · revizija '+workshop.version]);
      for (const stage of ['M','R-A','R-B','N'] as const) {
        const trial = workshop.trials[stage];
        if (trial?.predicted) body += wordParagraphs([stage+' · predviđeno prvo svjetlo tijekom prisutnosti · '+(trial.predicted === 'bez' ? 'bez odziva' : trial.predicted+' s')+(trial.ran?'':' · pokus još nije izveden')]);
      }
      for (const run of classroomEvidence(workshop)) {
        body += wordParagraphs([run.stage+' · početno Q = 0 · pragovi 300 lx i '+run.lower+'/350 lx'])
          + wordTable([lightTraceHeadings,...run.rows.map(traceCells)])
          + wordTable([['Pravilo','Promjene Q','Ulazak','Prvo svjetlo','Odziv od ulaska'],
            ...[run.single,run.dual].map((m,i)=>[i===0?'Jedan prag':'Dva praga',String(m.switches),resultText(m.entry),resultText(m.on),resultText(m.elapsed)])])
          + wordTable([['Zahtjev','Početak (ms)','Odziv releja (ms)','Trajanje'],
            ...run.dual.events.map(e=>[e.on?'Uključi':'Isključi',String(e.inputMs),String(e.outputMs??'—'),lightResponse(e)])]);
      }
      body += wordParagraphs(['Prvi razlaz R-A/R-B prema učeničkoj oznaci · '+(workshop.marked === 'isti' ? 'oba traga su jednaka' : workshop.marked ? workshop.marked+' s' : '—'),
        'Učionica, skladište i prodavaonica',workshop.conclusion||'—']);
    }
    return withBook(body+wordParagraphs(['Samostalna provjera',d.station.answer||'—','Opažanja i zaključak',d.note||'—',...stationAssess(d.unit,d.station).map((v,i)=>criteriaFor(d.unit)[i].description+' · '+(v.pass?'prolazi':'doradi'))]));
  }
  const lines = [
    pathNames[d.path] + ' · 4. razred',
    u.id + ' · ' + u.title,
    'Ishodi ' + u.outcomes,
    'Zadatak',
    u.task,
    'Dokaz rada',
    u.proof,
    ...(d.previousSubmission ? ['Nastavak iz školske predaje broj ' + d.previousSubmission] : []),
    ...(d.unit.startsWith('I') && d.prediction ? ['Predviđanje prije pokusa A',d.prediction] : []),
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
              ...(e.observation ? [observationLabel[e.observation.action], ...e.observation.detail.split('\n')] : []),
              ...(!e.observation || e.observation.action==='request' ? [e.request.metoda + ' ' + e.request.putanja + ' ' + e.request.tekst] : []),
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
  const evidence=lessonEvidence(d.unit);
  if(evidence && (d.lockAudit || d.p1Work || d.unit==='Z1.4' || isVoiceLesson(d.unit) || d.microWork || d.doorWork || evidence.keys.some(k=>d[k]) || d.usPlan || d.prediction || d.sketchRight!==undefined)){
    const {columns,row}=evidence;
    const calibration = d.unit === 'Z1.4';
    const prediction = calibration ? [
      'Predviđeni prikazani položaji prije kontrolnih dodira u pokusu A (x, y u px)',
      'K1 · ' + (d.inputs.prediction1 || '—'), 'K2 · ' + (d.inputs.prediction2 || '—'),
    ] : ['Predviđanje prije pokusa',d.prediction || '—'];
    let body=wordParagraphs([u.id+' · '+u.title,pathNames[d.path],u.task,...prediction]);
    if(d.unit==='Z1.3')body+=wordParagraphs(['Predviđeni primitak dodira: '+(d.inputs.prediction||'—'),
      'Prva razlika (ms): '+(d.inputs.firstMs||'—'),'Prvi primljeni par: '+(d.inputs.pair||'—')]);
    if(d.path==='us2' && d.unit==='U3.2' && d.doorWork){
      body+=wordParagraphs(doorNotes(d.doorWork));
      for(const table of doorTables(d.doorWork))body+=wordParagraphs([table.caption])+wordTable([table.headers,...table.rows]);
    }
    if(d.path==='us2' && isMicroLesson(d.unit) && d.microWork){
      body+=wordParagraphs(microNotes(d.unit,d.microWork));
      for(const table of microTables(d.unit,d.microWork))body+=wordParagraphs([table.caption])+wordTable([table.headers,...table.rows]);
    }
    if(planRows[d.unit])body+=wordTable([['Kriterij','Plan učenika'],...planRows[d.unit].map((v,i)=>[v,d.usPlan?.[i]||'—'])]);
    const images:Uint8Array[]=[];
    if(sketchText(d)){
      body+=wordParagraphs([sketchText(d)]);
      if(typeof document!=='undefined' && d.sketchRight!==undefined){
        images.push(touchSketch(d.sketchRight));
        body+=wordImage(images.length);
      }
    }
    if (d.unit === 'U6.2' && d.lockAudit) {
      const audit = d.lockAudit;
      body += wordParagraphs(['Sigurnosna radionica · T1–T6 · revizija ' + audit.revision,
        'Svaka proba počinje sa zaključanom bravom. Vrijeme služi za uparivanje dnevnika.'])
        + wordTable([['Proba / s','Uloga i radnja','Ime usluge','Korijen','Predviđanje'],
          ...lockProbes.map((p,i) => [p.id+' · '+p.time, p.role+' · '+p.action, p.nameMatches?'odgovara':'ne odgovara',
            p.knownRoot?'poznat':'nepoznat',audit.predictions[i]||'—'])]);
      for (const mode of ['A','B'] as const) {
        const rows = auditRows(audit, mode);
        body += wordParagraphs(['Dnevnik '+mode+' · '+rows.length+'/6 zapisa']);
        if (rows.length) body += wordTable([auditHeadings, ...rows.map(auditCells)]);
        if (rows.length === lockProbes.length) {
          const m = auditMetrics(rows);
          body += wordParagraphs(['Nedopuštena otključavanja · '+m.wrongUnlock,
            'Uspjele dopuštene radnje · '+m.allowedSuccess+'/'+m.expectedAllowed,
            'Nedopuštena očitanja · '+m.wrongDisclosure]);
        }
      }
      if (audit.rechecked) body += wordParagraphs(['T6 · poznat korijen umjesto nepoznatoga']) + wordTable([auditHeadings, auditCells(recheckRoot())]);
      body += wordParagraphs(['Prva različita odluka prema učeniku · '+(audit.marked||'—'), audit.explanation||'—']);
    }
    if (d.p1Work && (d.unit==='Z6.3'||d.unit==='Z6.4')) {
      const rows = p1WordRows(d.p1Work);
      if (rows.length) body += wordParagraphs(['P1 · mjerenje tijekom prekida']) + wordTable(rows);
    }
    const sources:string[]=[];
    for (const slot of ['A','B'] as const) {
      body+=wordParagraphs(['Pokus '+slot]);
      const trial=d.experiments?.[slot];
      if(trial?.kind!=='koraci'){
        body+=wordParagraphs(['Pokus još nije zabilježen.']);
        continue;
      }
      const frames=evidence.read(d,slot);
      body+=frames.length ? wordTable([columns,...frames.map(row)]) :
        wordParagraphs(['Stariji zapis sadrži ulaze i program.',...trial.inputs.map(i=>isVoiceLesson(d.unit) ? i.vrijeme+' ms · '+i.govor : JSON.stringify(i))]);
      sources.push((calibration?'Preslikavanje u pokusu ':d.unit==='Z1.3'?'Shema pokusa ':'Program pokusa ')+slot,...trial.source.split('\n'));
    }
    if (!calibration) {
      for (const [label,frames] of [['Radni trag',d.frames],['Trag za usporedbu',d.baseline]] as const) {
        if(frames.length)body+=wordParagraphs([label])+wordTable([columns,...frames.map(row)]);
      }
    }
    if (calibration) {
      body += wordParagraphs(['Učenikova usporedba kontrolnih točaka',
        'Najveće odstupanje po jednoj osi u A (px) · ' + (d.inputs.maxA || '—'),
        'Kontrolna točka najvećeg odstupanja u A · ' + (d.inputs.maxPoint || '—'),
        'Najveće odstupanje po jednoj osi u B (px) · ' + (d.inputs.maxB || '—')]);
    }
    return withBook(body+wordParagraphs(['Opažanja i zaključak',d.note || '—',
      ...(!calibration || d.checks.length ? ['Lokalna samoprovjera',...d.checks.map(c=>c.label+' · '+(c.pass?'prolazi':'doradi'))] : []),
      ...sources,calibration?'Završno preslikavanje':'Predani program',...d.source.split('\n')]), images);
  }
  if (isTemperatureLesson(d.unit) && (d.prediction || d.frames.length || d.baseline.length || d.experiments?.A || d.experiments?.B)) {
    const graphLesson = isTemperatureGraphLesson(d.unit);
    const images: Uint8Array[] = [];
    let body = wordParagraphs([u.id + ' · ' + u.title, pathNames[d.path], u.task, 'Predviđanje prije pokusa', d.prediction || '—', 'Opažanja i zaključak', d.note || '—']);
    const traces = (['A','B'] as const).map(slot => ({
      label: 'Spremljeni pokus ' + slot, rows: recordedTemperature(d, slot),
      missing: d.experiments?.[slot] ? 'Stariji zapis sadrži ulaze i program bez pripadajućeg grafa.' : 'Pokus još nije zabilježen.'
    }));
    if (graphLesson && d.baseline.length)
      traces.push({label:'Ranije sačuvan trag za usporedbu',rows:d.baseline,missing:''});
    const needsWorkingTrace = !d.experiments?.A && !d.experiments?.B ||
      graphLesson && (['A','B'] as const).some(slot => d.experiments?.[slot] && !recordedTemperature(d,slot).length);
    if (needsWorkingTrace && d.frames.length)
      traces.push({label:'Radni trag', rows:d.frames, missing:''});
    for (const {label, rows, missing} of traces) {
      if (!rows.length) { body += wordParagraphs([label, missing]); continue; }
      const table = [['Vrijeme (ms)','Očitanje (°C)','Odluka',graphLesson ? 'Dosadašnji maksimum (°C)' : 'Razlog'], ...rows.map(f=>temperatureRow(f,graphLesson))];
      body += wordParagraphs(graphLesson ? [label,peakDescription(rows)] : [label]) + wordTable(table);
      if (typeof document !== 'undefined') {
        images.push(temperaturePlotImage(rows));
        body += wordImage(images.length);
      }
    }
    if (d.unit === 'Z2.3') body += wordParagraphs([compareThresholds(d)]);
    const records = (['A','B'] as const).flatMap(slot => {
      const trial = d.experiments?.[slot];
      return trial?.kind === 'koraci' ? ['Pokus '+slot, JSON.stringify(trial.inputs), ...trial.source.split('\n')] : ['Pokus '+slot+' · nije zabilježen'];
    });
    return withBook(body + wordParagraphs([...records, 'Lokalna samoprovjera',
      ...d.checks.map(c => c.label + ' · ' + (c.pass ? 'prolazi' : 'doradi')), 'Predani program', ...d.source.split('\n')]), images);
  }
  return withBook(wordParagraphs(lines));
}
export function wordLines(lines:string[],table?:string[][]){
  return wordDocument(wordParagraphs(lines)+(table?wordTable(table):''));
}
function wordTable(rows:string[][]){
  const count=rows[0].length, width=Math.floor(9000/count);
  return '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid>'+
    ('<w:gridCol w:w="'+width+'"/>').repeat(count)+'</w:tblGrid>'+
    rows.map((row,i)=>'<w:tr>'+row.map(cell=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/>'+
      (i===0?'<w:shd w:fill="E4F0EF"/>':'')+'</w:tcPr>'+wordParagraphs([cell])+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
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
