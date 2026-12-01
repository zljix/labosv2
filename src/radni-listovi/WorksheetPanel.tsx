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
  frames,
}: {
  sheet: Worksheet;
  source?: string;
  notes?: string;
  save?: (s: string) => void;
  answers?: string[];
  frames?: number[][];
}) {
  const images = useMemo(() => (frames ?? []).map(f => f.length === 1024 ? frameImage(f) : undefined), [frames]);
  const checks = frames && checkFrames(frames);
  function downloadWord() {
    const pictures = images.flatMap((url, i) => {
      if (!url) return [];
      const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
      return [{ label: i ? 'B · nakon pomaka' : 'A · prije pomaka', bytes }];
    });
    const text = notes ? [...answers, 'Moj zapis pokusa', notes] : answers;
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
      {sheet.code === 'OP-17' && <section>
        <h4>Samoprovjera memorijskog crteža</h4>
        {checks ? <>
          {images.map((url, i) => url && <figure key={i}>
            <img src={url} alt={'Memorijski crtež ' + (i ? 'B nakon pomaka' : 'A prije pomaka')} width="512" height="256" style={{maxWidth:'100%',height:'auto',border:'1px solid currentColor'}} />
            <figcaption>{i ? 'B · nakon pomaka' : 'A · prije pomaka'}</figcaption>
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
