import lessons from './lessons.json';
export type PilotId = keyof typeof lessons;
export const isPilot = (id: string): id is PilotId => Object.hasOwn(lessons, id);
export const isStation = (id: string): id is Extract<PilotId, `Z5.${string}` | `U9.${string}`> =>
  isPilot(id) && /^(Z5|U9)\./.test(id);
export const isThird = (id: string): id is PilotId => isPilot(id) && /^(IO1|C1|C4)-/.test(id);
export { lessons };
export const phases = [
  '0–10 min · Predviđanje',
  '10–25 min · Vođeni primjer',
  '25–50 min · Vlastiti pokus',
  '50–75 min · Samostalna provjera',
  '75–90 min · Zaključak i predaja',
];
// The middle three instructions are specific to the apparatus and the evidence expected.
export const steps: Record<PilotId, [string, string, string, string]> = {
  'C1-01': [
    'Serijski izlaz prikazuje poruke pločice. Temperaturni senzor mjeri ulaz, a LED i servo pokazuju odluku programa.',
    'Pokreni P0 i pročitaj početni ispis. Predvidi što će se promijeniti kad u programu urediš tekst poruke.',
    'Upiši vlastitu poruku, ponovno pokreni program i zabilježi ispis. Na kraju prvog sata spremi školsku reviziju. Nakon nastavka otvori drugi dio.',
    'Pokreni model. Na senzoru zadaj prvo 25 °C pa 28 °C. Pri svakom očitanju usporedi odluku u ispisu s LED-om i servom te zabilježi dokaz.',
  ],
  'IO1-11': [
    'Referenca je poznata vrijednost. Odstupanje je očitanje umanjeno za referencu. ID uzorka označuje jedno mjerenje.',
    'Na mjernoj postaji izračunaj odstupanje obaju senzora od iste reference. Zatim u HTTP simulatoru pokreni čvor i očitaj ID prvog uzorka.',
    'Promijeni temperaturu. U dnevnike uređaja i preglednika prenesi identifikator i vrijednost istog novog uzorka. Spremi početni pokus iz HTTP postaje.',
    'Na novom paru bez pomoći odredi senzor s manjim odstupanjem. Potvrdi zaključak brojevima i istim ID-om na oba kraja.',
  ],
  'IO1-12': [
    'HTTP zahtjev traži radnju. Prihvat na poslužitelju prethodi potvrdi pločice (ACK).',
    'Pokreni simulator, u pregledniku očitaj status te zadaj OPEN. Pronađi njegov ID u dnevniku i stanje izlaza nakon potvrde.',
    'Ponovi s CLOSE i AUTO. Zapiši redni broj zahtjeva, odgovor, ACK i opaženi položaj za svaki slučaj.',
    'Na novu naredbu predvidi učinak prije slanja, zatim pronađi potvrdu baš te naredbe i sačuvaj pokus.',
  ],
  'IO1-13': [
    'Interval je vrijeme između dvaju očitanja. Pobuda može početi i završiti između uzoraka.',
    'U modelu kratke pobude promatraj alarm između dva očitanja. Prebroji uzorke koji padaju unutar pobude.',
    'Izvedi isti događaj s intervalima od 2 s i 3 s. U simulatoru promijeni interval i zabilježi odvojene vremenske crte.',
    'Pomakni početak događaja i ponovi obje izvedbe. Obrazloži kada dulji interval ipak registrira događaj.',
  ],
  'IO1-14': [
    'HTTP dohvat prikazuje zadnji raspoloživi uzorak u trenutku upita. MQTT pretplatniku šalje objavu tijekom aktivne pretplate.',
    'Usporedi dva pretplatnička događaja s jednim HTTP dohvatom. Prati vrijeme nastanka i vrijeme primitka.',
    'U modelu promijeni samo interval dohvata i usporedi ista tri ID-a. U mrežnoj postaji zabilježi označene poruke i HTTP razmjenu.',
    'Povećaj interval pa predvidi koji će ID izostati iz prikaza HTTP-a. Objasni najstariji prikazani uzorak.',
  ],
  'IO1-15': [
    'Potvrda poslužitelja govori o primitku. Stanje uređaja i njegov ACK pokazuju je li naredba djelovala.',
    'Usporedi OPEN u HTTP dnevniku s naredbom objavljenom na MQTT temi. Pronađi ID i cilj.',
    'Promijeni cilj, prati predaju, primitak i izlaz. Zapiši dvije potvrde i navedi tko je koju izdao.',
    'Samostalno zadaj novu naredbu. Odredi dokazuje li povratna poruka učinak i pokaži uz nju opaženi izlaz.',
  ],
  'C4-03': [
    'Biblioteka sadrži funkcije koje drugi program poziva preko dogovorenog imena, ulaza i povratne vrijednosti.',
    'Otvori izvornu datoteku učeničke biblioteke. Za korekciju sirovom očitanju u °C dodaj pomak u °C. Prati smjer signala do ventila.',
    'Dopuni korekciju S1 i izbor impulsa S2. Navedi jedinice, dopuštene vrijednosti i rezultat pogrešnog ulaza. Pokreni program A i zabilježi aktualni pokus.',
    'Odaberi druge ulaze. U dva poziva pokaži korekciju i izbor impulsa za otvoren i zatvoren položaj.',
  ],
  'C4-04': [
    'Ispitni program poziva javne funkcije na poznatim ulazima i uspoređuje opaženi s očekivanim rezultatom.',
    'Učitaj prethodnu biblioteku. U editoru napiši mali ispitni program i pozovi funkciju korekcije s poznatom točkom.',
    'Dodaj donju i gornju granicu te nevaljan ulaz. Za svaki ispiši očekivani i opaženi ishod. Spremi izvor ispitnog programa i pokreni ga.',
    'Pronađi jedno odstupanje, popravi funkciju i ponovi iste testove. Zabilježi trag prije i nakon popravka.',
  ],
  'C4-05': [
    'Javno sučelje je ugovor između programa i biblioteke. Oba klijenta moraju učitavati istu datoteku.',
    'Učitaj svoju biblioteku. Na novome ulazu samostalno pokaži prihvatljivu i odbijenu naredbu S3.',
    'Pokreni program A pa B. Pronađi oba mjesta uvoza ili uključivanja i pokaži do koje datoteke vode. Sačuvaj oba pokusa.',
    'Zadaj nevaljan cilj nakon valjanog. Provjeri da ranije stanje izlaza preživi odbijanje i pokaži ga u zapisniku.',
  ],
  'C4-06': [
    'Klijent A reagira na temperaturu, a B na vrijeme. Istoj biblioteci mogu zadati jednak položaj ventila.',
    'U programu A prijeđi temperaturni prag. U programu B pronađi vremenski trenutak u kojem traži isti položaj.',
    'Spremi obje izvedbe nad istom bibliotekom. Usporedi položaj, impuls i LED za isti cilj i navedi različite uzroke zahtjeva.',
    'Ponovi za zatvoreni položaj. Prema ispisu drugom učeniku objasni kako razlikovati A od B kada su im izlazi jednaki.',
  ],
  'C4-07': [
    'Promjena jednog pravila u zajedničkoj biblioteci može utjecati na oba klijenta. Za usporedbu treba ponoviti iste ulaze.',
    'Učitaj ispravnu biblioteku iz prethodnog dvosata. Pokreni oba klijenta i spremi njihove početne pokuse. Zabilježi početnu inačicu tipkom u ovom dvosatu.',
    'U zajedničkoj funkciji izbora impulsa povećaj samo impuls otvaranja za 20 µs. Ponovi oba klijenta na istim ciljevima. Sačuvaj nove A i B pokuse.',
    'Pokaži razliku pri otvaranju za oba klijenta i nepromijenjen impuls pri zatvaranju. Priloži obje inačice biblioteke i četiri rezultata.',
  ],
  'Z5.1': [
    'Čvor uzorku pridružuje oznaku, vrijeme i jedinice. POST šalje tijelo zahtjeva usluzi, a status 201 potvrđuje upis.',
    'S čvora P1 pošalji 22 °C i 55 %. U dnevniku spoji oznaku i tijelo zahtjeva s odgovorom usluge.',
    'Promijeni jednu vrijednost i vrijeme. Usporedi zapise te zapiši što se mora podudarati, a što razlikovati.',
    'Unesi nevaljanu vlagu. Obrazloži status i koliko je uzoraka ostalo dostupno.',
  ],
  'Z5.2': [
    'Identifikator razlikuje uzorke čak i kada imaju jednaku temperaturu. GET čita uzorak prema njegovoj oznaci.',
    'Pošalji dva različita mjerenja. Prepiši ID prvoga i učitaj ga u klijentskom pregledniku.',
    'Dohvati uzorke obrnutim redom. Za prvi usporedi izvorni ID, temperaturu i vlagu s vrijednostima u pregledniku.',
    'Zatraži nepostojeći ID, zatim ponovo valjani. Objasni zašto neuspješan dohvat ne smije promijeniti podatke.',
  ],
  'Z5.4': [
    'Vrijeme mjerenja pripada čvoru. Redoslijed upisa opisuje dolazak na poslužitelj. Zakašnjeli uzorak može doći posljednji.',
    'Iz P1 i P2 pošalji tri uzorka s različitim vremenima. Posljednjem zadaj vrijeme prije drugog uzorka.',
    'U pregledniku pronađi uzorak prema ID-u. Poveži tijelo zahtjeva, odgovor na upis i dohvat istog mjerenja.',
    'Poredaj tri prihvaćena uzorka po vremenu mjerenja i upiši njihove ID-eve. Objasni razliku prema redoslijedu primitka.',
  ],
  'U9.1': [
    'Relej mijenja stanje pri prijelazu praga. Vrijeme odziva je razlika između trenutka zahtjeva i stvarne promjene releja.',
    'Na oscilirajućem slijedu oko 200 lx postavi širinu pojasa na nulu. Prvo predvidi broj preklapanja.',
    'Izvedi niz, prebroji bridove i očitaj kašnjenje. Napiši zašto se i mali pomaci oko praga vide na izlazu.',
    'Ponovi s drugim razmakom uzoraka. Objasni odnos broja promjena i stvarnog vremena događaja.',
  ],
  'U9.2': [
    'Histereza ima odvojene granice za uključenje i isključenje. Unutar pojasa prethodno stanje odlučuje o izlazu.',
    'Spremi kontrolni niz bez histereze. Zapiši stanje releja pri jednom povratku prema pragu.',
    'Zadaj poluširinu 5 lx. Ponovi identičan niz u istom vremenu i usporedi preklapanja i odziv.',
    'Pronađi isto osvjetljenje pri dolasku iz tame i iz svjetla. Objasni dva različita stanja releja.',
  ],
  'U9.3': [
    'Širi pojas može smiriti relej i odgoditi uključivanje. Odabir ovisi o najvećem dopuštenom kašnjenju.',
    'Na istom slijedu usporedi poluširine 2 i 8 lx. Upiši broj promjena i kašnjenje na prvom trajnom zahtjevu.',
    'Ispitaj dodatnu širinu. Usporedi samo retke s jednakim vremenskim razmakom i podražajima.',
    'Od ponuđenih izvedbi izaberi najmirniju koja odgovara zadanom roku. Jednako mirne izvedbe usporedi prema kašnjenju.',
  ],
  UV1: [
    'Period treptanja je zbroj vremena uključenja i isključenja. Frekvencija u hercima jednaka je 1/T za T u sekundama.',
    'Dovrši strujni krug iz skice. Pokreni početni program s dva čekanja od 500 ms. Označi rub na kojem počinješ mjeriti.',
    'Postavi 250 ms uključenja i 750 ms isključenja. Izmjeri tri uzastopna perioda. Usporedi očekivani i opaženi period te frekvenciju.',
    'U kopiji promijeni samo jednu fazu. Zaustavi program, prekini jednu vezu u simulatoru, pronađi prekid i potvrdi oporavak. Za službenu provjeru vrati traženi ritam.',
  ],
  'ZB17.1': [
    'LOW i HIGH su logička stanja. Na strani A jedinica iznosi približno 3,3 V, a na strani B približno 5 V. DIR određuje smjer prijenosa.',
    'Na simuliranome spoju pronađi napajanja, zajedničku masu i DIR. Prije pritiska predvidi napone obiju strana.',
    'Otpusti i pritisni tipkalo. Izmjeri četiri napona, navedi jedinice i uz njih zapiši stanje GPIO-a.',
    'U zaustavljenoj simulaciji prekini napajanje VCCB, zatim usporedi izlaz prije i nakon vraćanja napajanja. Obrazloži smjer prijenosa.',
  ],
};
