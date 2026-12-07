import React from 'react';
import { fourthUrl, type FourthLesson } from './plan';
import { plannedTerms, workshops } from './us2Plan';

export function Us2Roadmap({ available }: { available: FourthLesson[] }) {
  const active = new Map(available.map(lesson => [lesson.id, lesson]));
  const ready = plannedTerms.filter(term => active.has(term.id)).length;
  const shared = plannedTerms.filter(term => term.id.startsWith('Z')).length;

  function lessonLink(id: string) {
    const lesson = active.get(id);
    if (lesson) return <a href={fourthUrl('us2', lesson)}>{id} · {lesson.title}</a>;
    const planned = plannedTerms.find(term => term.id === id);
    return <span>{id}{planned && ' · ' + planned.title} (u planu)</span>;
  }

  return <div className="us2-roadmap">
    <details>
      <summary>Završne radionice i povezane vježbe</summary>
      <p>Za svaku cjelinu predviđena je jedna glavna dodjela. Povezane vježbe služe za pripremu i provjeru pojedinog koraka.</p>
      {workshops.map(unit => <details className="us2-roadmap-unit" key={unit.anchor}>
        <summary>{unit.theme} · {unit.title}</summary>
        <p><strong>Glavna dodjela</strong> · {lessonLink(unit.anchor)}</p>
        <p>{unit.action}</p>
        <p><strong>Dokaz prema radnom listu</strong> · {unit.evidence}</p>
        <h3>Povezane vježbe</h3>
        <ul>{unit.related.map(id => <li key={id}>{lessonLink(id)}</li>)}</ul>
      </details>)}
    </details>
    <details>
      <summary>Plan nadoknade i ishodi US 2</summary>
      <p>U ovom izdanju dostupno je <strong>{available.length} od 78</strong> godišnjih termina. Plan predviđa
        {' '}{plannedTerms.length} nadoknada, od kojih je {shared} zajedničkih s IoT-om 2, a {plannedTerms.length - shared} pripada samo US-u 2.
        {' '}U putanju je uključeno {ready} od {plannedTerms.length} nadoknada.</p>
      <p>Broj termina označava mjesto u cjelovitom godišnjem rasporedu. Popis dostupnih vježbi ima uzastopne redne brojeve.</p>
      {workshops.map((unit, index) => {
        const previousEnd = index > 0 ? workshops[index - 1].endSlot : 0;
        const terms = plannedTerms.filter(term => term.slot > previousEnd && term.slot <= unit.endSlot);
        return <details className="us2-roadmap-unit" key={unit.anchor}>
          <summary>{unit.theme} · broj nadoknada {terms.length}</summary>
          <ol className="us2-plan-terms" aria-label={'Godišnji termini za cjelinu ' + unit.theme}>
            {terms.map(term => {
              const lesson = active.get(term.id);
              return <li key={term.id} value={term.slot}>
                {lesson ? lessonLink(term.id) : <span>{term.id} · {term.title}</span>}
                <small>{lesson ? 'Dostupno u putanji' : 'Planirano'} · ishodi {term.outcomes}</small>
              </li>;
            })}
          </ol>
        </details>;
      })}
      <details className="us2-roadmap-unit">
        <summary>Redoslijed dorade i provjere</summary>
        <ol>
          <li>Usporediti prijenos dodira u Z1.3 i kalibraciju u Z1.4. Provjeriti da se raniji radovi Z1.1 i Z1.2 mogu ponovno otvoriti i izvesti.</li>
          <li>Provjeriti tragove tipkala u U2.2 i rasvjete u U9.2–3, zatim uzorkovanje impulsa u PLC12 i istodobne događaje u U8.6.</li>
          <li>Za zajedničke vježbe početi s upravljanjem dvjema zonama u Z3.5 i zakašnjelim uzorkom u Z6.6. Provjeriti odvojene evidencije za oba predmeta.</li>
          <li>Uključiti lokalnu provjeru certifikata u U5.4, zatim preostale senzorske, upravljačke i PLC vježbe.</li>
          <li>U razredu izmjeriti trajanje novih vrsta radionica i zabilježiti gdje učenicima treba pomoć. Prije objave cijele putanje provjeriti svih 78 termina.</li>
        </ol>
      </details>
      <details className="us2-roadmap-unit">
        <summary>Tijek i bodovanje novog dvosata</summary>
        <p>U prvih 10 minuta upoznaj prizor, a do 25. minute upiši predviđanje. Pokus A traje od 25. do 50. minute.
          Spremi prvi rezultat najkasnije u 45. minuti. Od 50. do 75. minute ponovi iste ulaze u pokusu B uz jednu izmjenu.
          Posljednjih 15 minuta provjeri novi slučaj i obrazloži prvi razlaz.</p>
        <p>Od 10 bodova po dva pripadaju ponovljivom A, prvom ishodu, drugom ishodu, ponovljivom B i usporedbi
          potkrijepljenoj tragom. Postojeće dodjele primjenjuju svoju raniju rubriku.</p>
      </details>
    </details>
  </div>;
}
