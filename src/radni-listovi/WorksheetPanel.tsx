import { download } from '../project/archive';
import { stages, type Worksheet } from './catalog';
import { worksheetWord } from './word';

export function WorksheetPanel({
  sheet,
  source,
  notes = '',
  save,
  answers = [],
}: {
  sheet: Worksheet;
  source?: string;
  notes?: string;
  save?: (s: string) => void;
  answers?: string[];
}) {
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
      {save && (
        <label className="lesson-answer">
          Moj zapis pokusa i zaključak
          <textarea maxLength={4000} rows={4} value={notes} onChange={(e) => save(e.target.value)} />
        </label>
      )}
      <button
        type="button"
        onClick={() =>
          download(
            sheet.code + '-radni-list.docx',
            worksheetWord(sheet, [...answers, ...(notes ? ['Moj zapis pokusa', notes] : [])], source),
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          )
        }
      >
        Preuzmi radni list {sheet.code} za Word
      </button>
    </section>
  );
}
