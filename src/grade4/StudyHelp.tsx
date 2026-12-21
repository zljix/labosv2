import type { StudyGuide } from './study';
import './study.css';

interface Props {
  guide: StudyGuide;
  id: string;
  panel?: boolean;
  expanded?: boolean;
}
export function StudyHelp({guide, id, panel, expanded}: Props) {
  const orm = /^I[1-5]\./.test(id);
  const api = /^I([6-9]|1[0-4])\./.test(id) && id !== 'I6.1';
  return (
    <details className="lab-study" open={expanded} data-study={id}>
      <summary>Kako usporediti rezultate</summary>
      {panel && <p>{guide.before}</p>}
      {guide.us && <p><strong>Poveži s US 2</strong> · {guide.us}</p>}
      <ol>
        <li><strong>Polazni pokus</strong> · {guide.a}</li>
        <li><strong>Usporedba</strong> · {guide.b}</li>
        <li><strong>Provjeri dokaz</strong> · {guide.check}</li>
      </ol>
      {!expanded && orm && <p>Za predaju u datoteci pokus.ts ostavi program iz pokusa B.
        Ako ga izmijeniš, ponovi i ponovno zabilježi B.</p>}
      {!expanded && api && <p>Školska provjera ponavlja A i B zasebno na početnoj bazi s dvama mjerenjima.
        Odaberi različite zahtjeve ili programe s različitim ishodima i barem jednim uspješnim odgovorom.
        Nakon zadnje izmjene programa ponovno zabilježi B.</p>}
      {expanded && <p>Prvo upiši predviđanje. Nakon spremanja pokusa A ono ostaje zaključano.
        Za neovisnu provjeru zadrži postavku iz B.</p>}
    </details>
  );
}
