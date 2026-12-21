import type {FieldId} from './fieldLessons';
const prompts:Record<FieldId,[string,string,string,string,string,string]>={
 'Z1.1':[
  'Dodirni zaslon ima 320 × 240 piksela. Koordinate počinju gore lijevo. X raste udesno, Y prema dolje. Unutar početne zone (x od 70 do 250, y od 65 do 165) svaki dodir preklopi relej. Izvan zone relej zadržava stanje.',
  'Za dodire (160,115), (250,115) i (251,115) predvidi pripadnost zoni i stanje releja nakon svakoga. Početno je isključen.',
  'Pokreni zadani niz i zabilježi pokus A. Prati kako redoslijed dvaju unutarnjih dodira utječe na relej. Usporedi dva susjedna piksela na desnom rubu.',
  'Nastavi postojeći trag. Upiši x = 160 i y = 115, odaberi „Izvedi korak” i zabilježi B. Objasni zašto isti dodir može uključiti ili isključiti svjetlo.',
  'Započni novi trag i pokazivačem dodirni zaslon najprije unutar, zatim izvan početne zone. Usporedi označenu točku s koordinatama u tablici.',
  'Navedi jedan prihvaćen i jedan vanjski dodir te objasni razliku između pripadnosti zoni i stanja releja.'],
 'Z1.2':[
  'Program prihvaća dodir kada obje koordinate pripadaju pravokutniku. Znak <= uključuje i zadnji piksel. U ovoj vježbi mijenjaš samo desni rub.',
  'Na skici postavi desni rub na 275. Predvidi odluke za x = 265 i 285 uz y = 100. Skica bilježi tvoje predviđanje.',
  'S izvornim programom pokreni zadani niz i zabilježi A. Za oba dodira pročitaj stanje zone i releja. U kodu pronađi provjeru desnog ruba.',
  'U programu promijeni gornju granicu x s 250 na 275. Odaberi „Ponovi dodire iz A” i zabilježi B. Usporedi iste točke u obje tablice.',
  'Započni novi trag. Ispitaj x = 275 i 276 pri y = 100. Zatim provjeri jedan dodir iznad zone. Objasni zašto pomicanje desnog ruba ne mijenja gornji rub.',
  'U zaključku potkrijepi skicu koordinatama i odlukama iz A i B.'],
 'Z6.1':[
  'ADC je analogno-digitalni pretvornik. Njegov brojčani izlaz zovemo ADC kod. U modelu mokra referenca 1000 predstavlja 100 %, a suha 3000 predstavlja 0 %. Između njih vlaga se računa kao 100 × (suho − ADC kod) / (suho − mokro).',
  'Predvidi vlagu pri 1000, 3000 i 2000. Objasni u kojem smjeru raste ADC kod kada se tlo suši.',
  'Pokreni zadani niz i zabilježi A. Poveži krajnje točke s referencama i usporedi očitanje sredine s izračunom.',
  'Uz iste reference dopiši uzorak ADC 1500 tipkom „Izvedi korak”. Zabilježi B i provjeri četvrtu točku ručnim izračunom.',
  'Započni novi trag. Upiši mokru referencu 800, suhu 2800 i očitanje 1800. Izvedi korak i obrazloži zašto dvije različite kalibracije mogu pokazati isti postotak.',
  'Navedi obje reference, barem jednu međuizračunatu vrijednost i smjer pretvorbe.'],
 'Z6.2':[
  'Alarm se uključuje kad je izračunata vlaga strogo manja od zadanog praga. Prag je odluka uređaja nakon pretvorbe ADC očitanja u postotak.',
  'Predvidi stanja alarma pri 26, 25 i 24 % ako je prag 25 %. Što očekuješ pri točnoj jednakosti?',
  'Pokreni zadani niz s pragom 25 % i zabilježi A. U tablici pronađi prvi uključen alarm, njegov ADC i vrijeme.',
  'Postavi prag na 35 %. Odaberi „Ponovi A s odabranim pragom” i zabilježi B. Usporedi prvi alarm u oba pokusa uz nepromijenjene reference i vremena.',
  'Započni novi trag. Pri pragu 35 % provjeri ADC 2300 i 2320. Izračunaj vlagu i obrazloži razliku u odluci.',
  'Za svaki prag upiši vrijeme i vlagu pri prvom alarmu.'],
 'Z6.3':[
  'Čvor odlučuje o alarmu i kad ne može poslati podatke. Preglednik tada prikazuje zadnji primljeni uzorak. Njegova vremenska oznaka govori koliko je podatak star.',
  'Predvidi što će se promijeniti na čvoru i u pregledniku kada se tlo osuši tijekom prekida veze.',
  'Pokreni zadani niz s dostupnom vezom i zabilježi A. Pronađi prvi alarm te lokalnu i udaljenu vlagu u istom trenutku.',
  'Odaberi „Ponovi A s prekidom nakon prvog uzorka” i zabilježi B. Drugi korak prekida vezu prije nego što se na trećem promijeni očitanje.',
  'U trećem i četvrtom retku usporedi lokalni alarm s vremenom i vlagom u pregledniku. Objasni zašto prikaz može ostati isti dok alarm mijenja stanje.',
  'Zapiši dva vremena: trenutak lokalnog alarma i vrijeme posljednjeg primljenog uzorka.'],
 'Z6.4':[
  'Kad nema prijenosa, čvor nastavlja mjeriti. Ovaj model po povratku veze šalje trenutačno mjerenje. ID uzorka sastoji se od oznake T i vremena mjerenja.',
  'Predvidi koji će ID prikazati preglednik ako se veza vrati tek pri zadnjem koraku.',
  'Pokreni zadani niz i zabilježi A. Pronađi dvije lokalne promjene tijekom prekida. Usporedi njihove postotke s prikazom preglednika.',
  'Odaberi „Ponovi A s povratkom veze na zadnjem uzorku” i zabilježi B. Usporedi zadnja dva retka i označi prvi uspješno poslani novi uzorak.',
  'Započni novi trag s isključenom vezom i izvedi korak. Zatim vrati vezu i izvedi drugi korak. Objasni razliku između praznog prikaza i starog uzorka u A.',
  'Navedi zadnji stari ID i prvi svježi ID, njihova vremena i vlagu. Objasni što se dogodilo s očitanjima nastalima tijekom prekida.']
};
export function FieldWorksheet({id,prediction,onPrediction,sketch,onSketch,disabled}:{
 id:FieldId;prediction:string;onPrediction:(v:string)=>void;sketch:number;onSketch:(n:number)=>void;disabled:boolean;
}){
 const [concept,predict,first,second,independent,proof]=prompts[id];
 return <><p>{concept}</p><h3>Prvi školski sat · predviđanje i pokus A</h3>
   <ol><li><b>Predviđanje · 10 min.</b> {predict}</li><li><b>Vođeni pokus · 20 min.</b> {first}</li>
   <li><b>Čitanje rezultata · 15 min.</b> U zapisnik upiši redak koji potvrđuje ili mijenja tvoje predviđanje. Navedi ulaz i opaženi izlaz.</li></ol>
   {id==='Z1.2' && <label>Skica · desni rub x = {sketch}<input type="range" min={70} max={319} step={1} value={sketch} disabled={disabled} onChange={e=>onSketch(Number(e.target.value))}/>
    <span className="g4-sketch" role="img" aria-label={'Predviđena zona od x 70 do '+sketch+', od y 65 do 165'}><i style={{width:(sketch-69)/320*100+'%'}}/></span></label>}
   <label>Moje predviđanje prije pokusa A<textarea maxLength={2000} value={prediction} disabled={disabled} onChange={e=>onPrediction(e.target.value)}/></label>
   <h3>Drugi školski sat · pokus B i provjera</h3><ol>
   <li><b>Pokus B · 20 min.</b> {second}</li><li><b>Samostalna provjera · 15 min.</b> {independent}</li>
   <li><b>Zaključak i predaja · 10 min.</b> {proof} Provjeri spremljene tablice i preuzmi Word zapisnik.</li></ol></>;
}
