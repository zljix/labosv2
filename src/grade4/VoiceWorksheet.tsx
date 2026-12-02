import {ResultTable} from './ResultTable';
import type {Frame} from './scenarios';
import {voiceColumns,voiceRow} from './voiceLesson';

export function VoiceTable({frames,caption}:{frames:Frame[];caption:string}) {
  return <ResultTable frames={frames} caption={caption} columns={voiceColumns} row={voiceRow}/>;
}

export function VoiceWorksheet({synonym,prediction,onPrediction,readOnly}:{
  synonym:boolean;prediction:string;onPrediction:(value:string)=>void;readOnly:boolean;
}) {
  return <>
    <h3>Prvi školski sat · pokus A</h3>
    {synonym ? <ol>
      <li><strong>Predviđanje · 10 min.</strong> Sinonimi su različiti izrazi za istu namjeru. Osobi „upali svjetlo” znači isto što i „uključi svjetlo”. Pregledaj uvjet za uključivanje u programu i predvidi kako će obraditi prvi izraz dok je rasvjeta isključena.</li>
      <li><strong>Početni pokus · 20 min.</strong> Pokreni zadani niz i zabilježi pokus A. Pronađi „Upali svjetlo!” i pročitaj namjeru, rasvjetu i poruku. Usporedi s retkom za „UKLJUČI SVJETLO.”.</li>
      <li><strong>Čitanje koda · 15 min.</strong> Prati kako program iz prijepisa uklanja okolne razmake i završnu interpunkciju te velika slova pretvara u mala. U zapisnik upiši koji tekst nakon te pripreme dolazi do uvjeta za uključivanje.</li>
    </ol> : <ol>
      <li><strong>Predviđanje · 10 min.</strong> Prijepis je tekst izgovorene naredbe, a namjera je radnja koju program prepozna. Relej upravlja rasvjetom. Ako je rasvjeta uključena, predvidi stanje releja i poruku nakon „otvori prozor”.</li>
      <li><strong>Vođeni pokus · 20 min.</strong> Pokreni zadani niz i zabilježi pokus A. U prvom retku poveži „uključi svjetlo” s namjerom, stanjem rasvjete i odgovorom. Isti postupak ponovi za preostala dva retka.</li>
      <li><strong>Provjera izgovora ili prijepisa · 15 min.</strong> Poslušaj jednu snimku do kraja ili upiši njezin prijepis i odaberi „Izvedi korak”. Usporedi novi redak s istom naredbom u A. Ako koristiš mikrofon, pročitaj koji je tekst preglednik prepoznao.</li>
    </ol>}
    <label>Moje predviđanje prije pokusa A<textarea disabled={readOnly} maxLength={2000}
      value={prediction} onChange={event=>onPrediction(event.target.value)}/></label>
    <h3>Drugi školski sat · pokus B i usporedba</h3>
    {synonym ? <ol>
      <li><strong>Proširi pravilo · 20 min.</strong> Pronađi uvjet koji prepoznaje „uključi svjetlo”. Operator <code>||</code> znači „ili”. Proširi uvjet drugom usporedbom za „upali svjetlo”, a naredbu za isključivanje sačuvaj. Odaberi „Ponovi naredbe iz A” pa zabilježi pokus B.</li>
      <li><strong>Usporedi rezultate · 15 min.</strong> U tablicama A i B pronađi isti trenutak za sinonim. U zaključak upiši obje namjere i stanja rasvjete. Zatim provjeri obje izvorne naredbe i opiši kako program reagira na „otvori prozor”.</li>
      <li><strong>Samoprovjera i predaja · 10 min.</strong> Odaberi „Provjeri zadani niz”. Ako neki korak traži doradu, popravi program, ponovi naredbe iz A i ponovno zabilježi B. Preuzmi Word zapisnik s oba pokusa.</li>
    </ol> : <ol>
      <li><strong>Samostalni pokus · 20 min.</strong> Odaberi „Započni novi trag”. U polje „Prijepis naredbe” redom upiši „otvori prozor”, „UKLJUČI SVJETLO.” i opet „otvori prozor”. Nakon svakog unosa odaberi „Izvedi korak”. Zabilježi pokus B.</li>
      <li><strong>Objasni razliku · 15 min.</strong> U prvom i trećem retku pokusa B nepoznata naredba je ista. U zapisnik upiši oba stanja rasvjete i objasni što stanje prije naredbe ima s razlikom koju vidiš.</li>
      <li><strong>Provjera i predaja · 10 min.</strong> Provjeri djeluje li poznata naredba i s velikim slovima i točkom. Preuzmi Word zapisnik i provjeri ima li tvoje predviđanje, obje tablice i zaključak.</li>
    </ol>}
  </>;
}
