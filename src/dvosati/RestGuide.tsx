import type {RestUnit} from './restEvidence';
const guides={
  'Z5.1':{
    prediction:'Predvidi koliko će uzoraka biti spremljeno nakon prvog valjanog slanja, a koliko nakon slanja vlage 105 %.',
    first:'S čvora P1 pošalji 22 °C i 55 % pri 1000 ms. U prvoj razmjeni pronađi putanju POST /mjerenja i tijelo zahtjeva. Usporedi ID, vrijeme i obje mjerene veličine s odgovorom 201.',
    second:'Pomakni vrijeme na 2000 ms. Promijeni samo temperaturu, a izvor i vlagu zadrži. Pošalji drugo mjerenje i zapiši po čemu ga razlikuješ od prvoga.',
    probe:'Pošalji vlagu 105 %. Pročitaj odgovor 400 i usporedi broj pohranjenih uzoraka prije i poslije tog zahtjeva.',
    explain:'U pregledniku dohvati prvi prihvaćeni ID. Zatim pokušaj dohvatiti ID odbijenog slanja. Objasni zašto u dnevniku vidiš oba pokušaja, a u pohrani samo prihvaćene uzorke.',
    proof:'U samostalnu provjeru upiši konačan broj pohranjenih uzoraka. U zaključku navedi redak odbijenog zahtjeva i vrijednost koja ga je izazvala.',
  },
  'Z5.2':{
    prediction:'Dva uzorka mogu imati istu temperaturu i različitu vlagu. Predvidi po čemu će preglednik pronaći baš prvi.',
    first:'Pošalji dva mjerenja čvora P1, prvo pri 1000 ms, drugo pri 2000 ms. Ostavi temperaturu na 22 °C, a vlagu promijeni s 55 % na 65 %. Zapiši dvije oznake ID iz odgovora 201.',
    second:'Nakon drugog upisa dohvati prvi ID. U prikazu preglednika pronađi izvor, vrijeme i vlagu. U dnevniku odaberi prvi POST i provjeri da se te vrijednosti podudaraju.',
    probe:'Dohvati drugi pa prvi ID. Usporedi redoslijed odgovora s redoslijedom upisa. Zatraži oznaku X-99 pa ponovno jednu od valjanih oznaka.',
    explain:'U dnevniku usporedi zahtjeve sa statusima 404 i 200. Potkrijepi dvama redcima tvrdnju da pogrešna oznaka pri čitanju nije izbrisala mjerenje.',
    proof:'Upiši ID uspješnog dohvata nakon 404. U zaključku poveži jedan POST i jedan GET istog uzorka s vrijednostima iz preglednika.',
  },
  'Z5.4':{
    prediction:'Ako jedno očitanje kasni u prijenosu, hoće li redoslijed primitka još odgovarati vremenu mjerenja? Zapiši primjer.',
    first:'Pošalji mjerenje s P1 pri 1000 ms, zatim s P2 pri 3000 ms. Očitaj redni broj primitka, ID i vrijeme koje je poslao čvor.',
    second:'S P1 pošalji treći uzorak s vremenom 2000 ms. Zapiši redoslijed prva tri prihvaćena uzorka prema primitku. Usporedi ga s redoslijedom prema vremenu mjerenja.',
    probe:'U preglednik upiši ID zakašnjelog uzorka. U dnevniku otvori njegov POST i GET te usporedi oznaku, vrijeme, izvor, temperaturu i vlagu.',
    explain:'Složi tri uzorka po vremenu mjerenja i obrazloži gdje pripada zakašnjeli. Provjeri možeš li to zaključiti promatrajući samo redne brojeve primitka.',
    proof:'U samostalnu provjeru upiši ID-eve prva tri prihvaćena uzorka poredane po vremenu mjerenja. U zaključku poveži redne brojeve upisa i dohvata zakašnjelog uzorka.',
  }
};
export function RestGuide({unit,prediction,onPrediction,disabled}:{unit:RestUnit;prediction:string;onPrediction:(v:string)=>void;disabled:boolean}){
  const g=guides[unit];
  return <section><h3>Prvi školski sat · čvor i upis</h3>
    <p>Čvor šalje mjerenje zahtjevom POST. Tijelo zahtjeva nosi podatke kao JSON, skup imenovanih vrijednosti. Oznaka ID prati jedan uzorak. Status 201 znači da je poslužitelj spremio novi uzorak, a 400 da je odbio podatke. U odgovoru 201 zaglavlje Location sadrži adresu pohranjenog uzorka. U dnevniku odaberi uspješni POST i dohvati zapis s te adrese. Preglednik šalje GET, a u odgovoru možeš usporediti ID, vrijeme i vlagu s prvim upisom. Status 200 znači da ga je pronašao, a 404 da traženi ID nije pohranjen.</p>
    <ol><li><strong>Predviđanje · 10 min.</strong> {g.prediction}</li><li><strong>Vođeni pokus · 20 min.</strong> {g.first}</li><li><strong>Usporedba · 15 min.</strong> {g.second}</li></ol>
    <label>Predviđanje prije prvog slanja<textarea value={prediction} disabled={disabled} maxLength={2000} onChange={e=>onPrediction(e.target.value)}/></label>
    <h3>Drugi školski sat · dohvat i tumačenje</h3>
    <ol><li><strong>Samostalni pokus · 20 min.</strong> {g.probe}</li><li><strong>Tumačenje · 15 min.</strong> {g.explain}</li><li><strong>Zaključak i predaja · 10 min.</strong> {g.proof} Preuzmi Word zapisnik i provjeri jesu li u njemu baš ti zahtjevi i odgovori.</li></ol>
  </section>;
}
