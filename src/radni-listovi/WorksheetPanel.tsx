import type {TrialLog} from './pokusi';
import {optionalCriteria} from './pokusi/rubrics';
import {calendarCriteria,calendarScores,type CalendarEvidence} from './calendarCheck';
import {layoutRows,layoutScores,layoutCriteria,type LayoutEvidence} from './layoutCheck';
import {blockRows,type BlockRun} from './blockCheck';
import {ahtScores} from './ahtWorksheet.js';
function measurementText(e:any) {
  if(!e)return [];
  const rows:string[]=[];
  for(const [key,label] of [['a','A'],['b','B'],['recovery','Povratak na 0x38']]){
    const v=e[key];if(v)rows.push(label+' · 0x38 · pretvorba '+v.triggerMs.toFixed(1)+' ms → čitanje '+v.timeMs.toFixed(1)+' ms · '+v.temperature.toFixed(1)+' °C · '+v.humidity.toFixed(1)+' % RH · '+v.bytes.map((b:number)=>b.toString(16).padStart(2,'0')).join(' '));
  }
  if(e.nackMs!==undefined)rows.push('0x39 · NACK · '+e.nackMs.toFixed(1)+' ms');
  if(e.messageMs!==undefined)rows.push('Serijski ispis 0x39: NACK · '+e.messageMs.toFixed(1)+' ms');
  return [...rows,...ahtScores(e).map(c=>c.points+'/'+c.maxPoints+' · '+c.description)];
}
import {oledScores,oledTraceText,type OledEvidence} from './oledCheck';
import {LoopPanel, loopReport} from './LoopPanel';
import type {Project} from '../project/model';
import type { EchoResult } from '../runtime/useRuntime';
import { useMemo } from 'react';
import { frameImage } from './frameImages';
import { checkFrames } from './frameCheck';
import { download } from '../project/archive';
import { stages, type Worksheet } from './catalog';
import { worksheetWord } from './word';

export function WorksheetPanel({
  sheet,
  source,
  notes = '',
  save,
  answers = [],
  loopProject, saveFile,
  measure,trialLog,calendar,layout,blocks,aht,setHumidity,oled, frames,
  echo,
}: {
  sheet: Worksheet;
  source?: string;
  notes?: string;
  save?: (s: string) => void;
  answers?: string[];
  loopProject?: Project;
  saveFile?: (file:string,text:string)=>void;
  measure?:()=>void;trialLog?:TrialLog;calendar?:CalendarEvidence; layout?:LayoutEvidence; blocks?:BlockRun;
  aht?:any; setHumidity?:(humidity:number)=>void;
  oled?: OledEvidence;
  frames?: number[][];
  echo?: EchoResult;
}) {
  const images = useMemo(() => (layout ? [layout.a?.bytes,layout.b?.bytes] : oled ? [oled.a?.bytes,oled.b?.bytes] : frames ?? []).map(f => f?.length === 1024 ? frameImage(f) : undefined), [frames,oled,layout]);
  const checks = frames && checkFrames(frames);
  const calendarText=calendar?[...calendar.rows,...calendarCriteria.map((c,i)=>(calendarScores(calendar)[i]?c.maxPoints:0)+'/'+c.maxPoints+' · '+c.description)]:[];
  const layoutText=layout ? [...layoutRows(layout),...layoutCriteria.map((c,i)=>(layoutScores(layout)[i]?c.maxPoints:0)+'/'+c.maxPoints+' · '+c.description)] : [];
  function downloadWord() {
    const pictures = images.flatMap((url, i) => {
      if (!url) return [];
      const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
      return [{ label: layout ? (i?'B · razdvojeni redci':'A · preklapanje') : oled ? (i ? 'B · traka od 16 piksela' : 'A · traka od 8 piksela') : i ? 'B · nakon pomaka' : 'A · prije pomaka', bytes }];
    });
    const text = notes ? [...answers, 'Moj zapis pokusa', notes] : [...answers];
    if(trialLog)text.push(trialLog.done?'Završen mjerni slijed':'Djelomičan mjerni slijed',...trialLog.rows);
    if(calendar)text.push(...calendarText);
    if(layout)text.push(...layoutText);
    if(blocks)text.push(...blockRows(blocks));
    if(aht)text.push(...measurementText(aht));
    if (oled) text.push(...oledTraceText(oled), ...oledScores(oled).map(c=>c.points+'/'+c.maxPoints+' · '+c.description));
    if (loopProject) text.push(...loopReport(loopProject));
    if (echo) text.push('Trag transakcija na adresi 0x38',
      ...echo.rows.map(r => [r.phase, r.operation, r.value].join(' · ')),
      ...(echo.omitted ? ['Dodatni događaji: ' + echo.omitted] : []),
      ...echo.criteria.map(c => c.points + '/' + c.maxPoints + ' · ' + c.description));
    download(sheet.code + '-radni-list.docx', worksheetWord(sheet, text, source, pictures),
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }
  return (
    <section className="lesson-content">
      <h3>
        {sheet.code} · {sheet.title} · 90 min
      </h3>
      <details>
        <summary>Raspored rada i dokaz za predaju</summary>
        <ol>
          {stages(sheet).map(([time, text]) => (
            <li key={time}>
              <b>{time}</b>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </details>
      <p>
        <strong>Dokaz za predaju</strong> {sheet.proof}
      </p>
      {loopProject && <LoopPanel key={loopProject.id} project={loopProject} save={saveFile}/> }
      {measure && <section><h4>Mjerni slijed</h4>
        {!trialLog && <ul>{optionalCriteria[sheet.code]?.map(c=><li key={c.id}>{c.description} · {c.maxPoints} boda</li>)}</ul>}
        <button type="button" onClick={measure}>Pokreni mjerni slijed</button>
        {trialLog&&<><p role="status">{trialLog.done?'Slijed dovršen':'Mjerenje u tijeku'} · {trialLog.points}/10 bodova</p>
        <ul>{trialLog.rows.map((row,i)=><li key={i} style={{whiteSpace:'pre-line'}}>{row}</li>)}</ul></>}</section>}
      {sheet.code==='OP-10' && <section><h4>Očitanja kalendara DS1302</h4>{calendarText.length?<ul>{calendarText.map(s=><li key={s}>{s}</li>)}</ul>:<p>Pokreni pokus s 2023. i 2024. godinom. Ovdje će se prikazati očitanja prije i poslije ponoći.</p>}</section>}
      {sheet.code==='OP-12' && <section><h4>Slike iz memorije OLED-a</h4>
        {!layout && <p>Pokreni program. Nakon što prikaže kutne oznake ili zadani raspored, ovdje će se pojaviti rezultat.</p>}
        {images.map((url,i)=>url&&<figure key={i}><img src={url} alt={i?'Ispravljeni raspored':'Preklapanje natpisa'} width="512" height="256" style={{maxWidth:'100%',height:'auto'}}/><figcaption>{i?'B · razdvojeni redci':'A · preklapanje'}</figcaption></figure>)}
        <ul>{layoutText.map(s=><li key={s}>{s}</li>)}</ul></section>}
      {sheet.code==='OP-11' && <section><h4>Prijenosi blokova virtualne kartice</h4>{blocks?<ol>{blockRows(blocks).map((s,i)=><li key={i}>{s}</li>)}</ol>:<p>Pokreni program i prati čitanje ili upis blokova 16382 i 16383.</p>}</section>}
      {sheet.code==='OP-13' && <section><h4>Mjerenja AHT10 i oporavak</h4>
        {!setHumidity && <p>Pokreni Arduino program kako bi postavio uvjete mjerenja.</p>}
        {[50,70].map((h,i)=><button type="button" disabled={!setHumidity} key={h} onClick={()=>setHumidity?.(h)}>{i?'B':'A'} · 24 °C · {h} % RH</button>)}
        <ul>{measurementText(aht).map(line=><li key={line}>{line}</li>)}</ul></section>}
      {sheet.code === 'OP-14' && <section>
        <h4>Trag sabirnice i slike s OLED-a</h4>
        {!oled ? <p>Pokreni Arduino program i prati potvrđene upise na 0x3C.</p> : <>
          <p>{oled.finished?'Promatranje je dovršeno.':'Promatranje prvih triju simuliranih sekundi…'}</p>
          {oled.finished && !oled.data && <p>Provjeri napajanje, adresu i vodove SDA i SCL pa ponovi pokus.</p>}
          <ul>{oledTraceText(oled).map(row=><li key={row}>{row}</li>)}</ul>
          {images.map((url,i)=>url && <figure key={i}><img src={url} alt={i?'Slika B s duljom trakom':'Slika A s kraćom trakom'} width="512" height="256" style={{maxWidth:'100%',height:'auto'}}/><figcaption>{i?'B · 16 piksela':'A · 8 piksela'} · {Math.round((i?oled.b:oled.a)!.timeMs)} ms</figcaption></figure>)}
          <ul>{oledScores(oled).map(c=><li key={c.id}>{c.points}/{c.maxPoints} · {c.description}</li>)}</ul>
          <p>Samoprovjera: {oledScores(oled).reduce((sum,c)=>sum+c.points,0)}/10 bodova.</p>
        </>}
      </section>}
      {sheet.code === 'OP-16' && <section>
        <h4>Trag I2C prijenosa</h4>
        {!echo ? <p>Pokreni MicroPython program. Zatim ovdje usporedi povratne bajtove i stanje uređaja.</p> : <>
          {!echo.completed && <p>Program je prekinut pogreškom. Pregledaj trag i poruku u konzoli.</p>}
          <table><caption>Uređaj 0x38 · bajtovi su heksadekadski</caption>
            <thead><tr><th>Faza</th><th>Postupak</th><th>Opaženo</th></tr></thead>
            <tbody>{echo.rows.map((r,i)=><tr key={i}><td>{r.phase}</td><td>{r.operation}</td><td>{r.value}</td></tr>)}</tbody>
          </table>
          {echo.omitted > 0 && <p>Dodatni događaji izvan prikaza: {echo.omitted}</p>}
          <ul>{echo.criteria.map(c=><li key={c.id}>{c.points}/{c.maxPoints} · {c.description}</li>)}</ul>
          <p>Samoprovjera: {echo.criteria.reduce((n,c)=>n+c.points,0)}/10 bodova.</p>
        </>}
      </section>}
      {sheet.code === 'OP-17' && <section>
        <h4>Samoprovjera memorijskog crteža</h4>
        {checks ? <>
          {images.map((url, i) => url && <figure key={i}>
            <img src={url} alt={'Memorijski crtež ' + (i ? 'B nakon pomaka' : 'A prije pomaka')} width="512" height="256" style={{maxWidth:'100%',height:'auto',border:'1px solid currentColor'}} />
            <figcaption>{oled ? (i ? 'B · traka od 16 piksela' : 'A · traka od 8 piksela') : i ? 'B · nakon pomaka' : 'A · prije pomaka'}</figcaption>
          </figure>)}
          <ul>{checks.map(c => <li key={c.id}>{c.points}/{c.maxPoints} · {c.explanation}</li>)}</ul>
          <p>Samoprovjera: {checks.reduce((n, c) => n + c.points, 0)}/10 bodova.</p>
        </> : <p>Pokreni program do kraja. Ovdje ćeš vidjeti posljednja dva prikaza i njihov rezultat.</p>}
      </section>}
      {save && (
        <label className="lesson-answer">
          Moj zapis pokusa i zaključak
          <textarea maxLength={4000} rows={4} value={notes} onChange={(e) => save(e.target.value)} />
        </label>
      )}
      <button type="button" onClick={downloadWord}>
        Preuzmi radni list {sheet.code} za Word
      </button>
    </section>
  );
}
