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
  oled, frames,
  echo,
}: {
  sheet: Worksheet;
  source?: string;
  notes?: string;
  save?: (s: string) => void;
  answers?: string[];
  loopProject?: Project;
  saveFile?: (file:string,text:string)=>void;
  oled?: OledEvidence;
  frames?: number[][];
  echo?: EchoResult;
}) {
  const images = useMemo(() => (oled ? [oled.a?.bytes,oled.b?.bytes] : frames ?? []).map(f => f?.length === 1024 ? frameImage(f) : undefined), [frames,oled]);
  const checks = frames && checkFrames(frames);
  function downloadWord() {
    const pictures = images.flatMap((url, i) => {
      if (!url) return [];
      const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
      return [{ label: oled ? (i ? 'B · traka od 16 piksela' : 'A · traka od 8 piksela') : i ? 'B · nakon pomaka' : 'A · prije pomaka', bytes }];
    });
    const text = notes ? [...answers, 'Moj zapis pokusa', notes] : [...answers];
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
