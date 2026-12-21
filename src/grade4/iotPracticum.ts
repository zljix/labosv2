import type {RequestData} from './drafts';

export interface TrialSetup { label:string; request?:RequestData; orm?:string }
export interface Practicum { question:string; investigate:string; independent:string; setups:TrialSetup[] }
const repository = 'const uredaji = baza.getRepository("Uredaj");\nconst mjerenja = baza.getRepository("Mjerenje");\n';
const program = (label:string, code:string):TrialSetup => ({label, orm:repository+code});
const readDevices = program('Čitaj uređaje', 'return await uredaji.find({order:{id:"ASC"}});');
const device = program('Stvori uređaj P3', 'const objekt = uredaji.create({id:"P3", naziv:"Rasadnik"});\nawait uredaji.save(objekt);\nreturn await uredaji.findOneByOrFail({id:objekt.id});');
const byDevice = (id:string) => program('Čitaj mjerenja za '+id,
  'const retci = await mjerenja.find({where:{uredaj:{id:"'+id+'"}}, relations:{uredaj:true}, order:{id:"ASC"}});\nreturn retci;');
const newReading = (id:string) => program('Dodaj mjerenje za '+id,
  'const uredaj = await uredaji.findOneByOrFail({id:"'+id+'"});\nconst redak = await mjerenja.save(mjerenja.create({uredaj, vrijednost:24.5, jedinica:"°C", vrijeme:2000}));\nreturn redak;');
const invalid = program('Provjeri vezu s P9', 'const prije = await mjerenja.count();\ntry {\n  await mjerenja.save({uredaj:{id:"P9"},vrijednost:24.5,jedinica:"°C",vrijeme:2000});\n  return {prije,poslije:await mjerenja.count(),ishod:"upisano"};\n} catch (e) {\n  return {prije,poslije:await mjerenja.count(),razlog:String(e.message)};\n}');
const series = program('Spremi tri uzorka', 'const ids = [];\nfor (const [id,vrijeme,vrijednost] of [["P1",1000,21],["P2",1500,27],["P1",2000,22]]) {\n  const uredaj = await uredaji.findOneByOrFail({id});\n  const zapis = await mjerenja.save({uredaj,vrijeme,vrijednost,jedinica:"°C"});\n  ids.push(zapis.id);\n}\nreturn ids;');
const range = (od:number,doMs:number) => program('Raspon '+od+'–'+doMs+' ms', 'const uredaj="P1", od='+od+', kraj='+doMs+';\nconst uzorci = await mjerenja.find({where:{uredaj:{id:uredaj}},order:{id:"ASC"}});\nconst raspon = uzorci.filter(r=>r.vrijeme >= od && r.vrijeme <= kraj);\nreturn {uredaj,od,do:kraj,raspon,prazan:uzorci.filter(r=>r.vrijeme < 0)};');
const modify = (save:boolean) => program(save?'Spremi izmjenu':'Izmijeni radnu kopiju',
  'const redak = await mjerenja.findOneByOrFail({id:1});\nredak.vrijednost = 28;\n'+(save?'await mjerenja.save(redak);\n':'')+'return {kopija:redak, pohranjeno:await mjerenja.findOneByOrFail({id:1}), kontrola:await mjerenja.findOneByOrFail({id:2})};');
const readRows = program('Čitaj oba zapisa', 'return await mjerenja.find({relations:{uredaj:true},order:{id:"ASC"}});');
const location = program('Dodaj P3 s lokacijom', 'await uredaji.save({id:"P3",naziv:"Rasadnik",lokacija:"dvorište"});\nreturn await uredaji.find({order:{id:"ASC"}});');
const get = (path:string, label=path):TrialSetup => ({label,request:{metoda:'GET',putanja:path,tekst:''}});
const all=get('/mjerenja'), one=get('/mjerenja/1'), unknown=get('/mjerenja/9999');
const body = (vrijednost:unknown,uredaj='P1',vrijeme=1000,jedinica='°C')=>({uredaj,vrijednost,jedinica,vrijeme});
const write = (label:string, value:unknown, path='/mjerenja', method='POST'):TrialSetup => ({
  label,request:{metoda:method,putanja:path,tekst:typeof value==='string'?value:JSON.stringify(value,null,2)}
});
const post=write('Temperatura 24,5 °C',body(24.5));
const put=write('Promijeni mjerenje 1',body(28),'/mjerenja/1','PUT');
const del=write('Obriši mjerenje 1','','/mjerenja/1','DELETE');
const wrong=write('Temperatura kao tekst',body('24.5'));
const missing=write('Bez jedinice',{vrijeme:1000,uredaj:'P1',vrijednost:24.5});
const malformed=write('Nedovršen JSON','{"uredaj":"P1"');
const upper=[84,85,86].map(v=>write(v+' °C',body(v)));
const humidity=(v:number)=>write(v+' %',body(v,'P1',1000,'%'),'/vlaga');
const humidList=get('/vlaga');
const publicFields=write('ID i bilješka iz klijenta',{...body(24.5),id:777,biljeska:'iz klijenta'});
const interval=get('/mjerenja?uredaj=P1&od=1000&do=2000','P1 od 1000 do 2000 ms');
const empty=get('/mjerenja?od=9000&do=9500','Raspon bez uzoraka');
const p2=write('Drugi uređaj',body(27,'P2',2000));
const unitError=write('Jedinica K',body(24.5,'P1',1000,'K'));
const deviceError=write('Nepostojeći P9',body(24.5,'P9'));
const lab=(question:string,investigate:string,independent:string,...setups:TrialSetup[]):Practicum=>({question,investigate,independent,setups});
export const iotPracticum:Record<string,Practicum>={
'I1.1':lab('Klasa opisuje svojstva svih uređaja, a objekt predstavlja jedan konkretan uređaj. Koji će redak odgovarati objektu P3?',
  'Pročitaj postojeće uređaje. Zatim stvori P3 i usporedi povratnu vrijednost sa stupcima id i naziv u tablici uredaji.',
  'Promijeni naziv objekta P3, ponovno ga spremi i objasni zašto isti ključ ne stvara četvrti uređaj.',readDevices,device),
'I1.2':lab('Jedan uređaj može imati više mjerenja. Hoće li dva jednaka očitanja različitih uređaja pripadati istom uređaju?',
  'Dodaj mjerenje za P1 i zabilježi A. Zatim dodaj mjerenje za P2 i zabilježi B. U rezultatu pronađi objekt uredaj, a u tablici mjerenja odgovarajući uredaj_id.',
  'Zadrži vrijednost i vrijeme te promijeni samo uređaj. Usporedi ID mjerenja i ID uređaja.',newReading('P1'),newReading('P2'),byDevice('P1')),
'I2.1':lab('Primarni ključ označava jedan redak, a strani ključ upućuje na redak druge tablice. Koji se ključ smije ponavljati u mjerenjima?',
  'Pročitaj uređaje i izdvoji mjerenja za P1. U obje tablice pronađi iste oznake uređaja i zapiši kojim mjerenjima pripadaju.',
  'Dodaj novi uzorak za P1. Predvidi koji će ključ dobiti novu vrijednost, a koji će ostati isti.',readDevices,byDevice('P1'),newReading('P1')),
'I2.2':lab('Strani ključ traži uređaj koji postoji. Hoće li pokušaj upisa za P9 ostaviti djelomičan redak?',
  'Za A prvo pokreni „Provjeri vezu s P9”. Pročitaj poruku i broj redaka prije i poslije pokušaja. Za B pokreni „Dodaj mjerenje za P1” i usporedi oba ishoda.',
  'U primjeru za P9 zamijeni P9 s P2. Ponovi upis i obrazloži promjenu. Prije predaje vrati program iz B.',newReading('P1'),invalid),
'I2.3':lab('Svojstvo objekta može imati drukčije ime od stupca. Mora li se promijeniti izraz zapis.vrijednost ako stupac nazoveš temperatura?',
  'Spremi i pročitaj jedno mjerenje. U model.ts svojstvu vrijednost dodaj name: "temperatura" uz type: "real". Pregledaj SQL, primijeni migraciju i ponovi upis.',
  'Pronađi isti ID u rezultatu i tablici. Usporedi naziv polja u programu s nazivom stupca nakon ponovnog otvaranja baze.',newReading('P1'),readRows),
'I3.1':lab('Repozitorij sprema objekte i vraća njihove identifikatore. Koja će se oznaka ponoviti kada P1 pošalje dva uzorka?',
  'Pregledaj početne retke, zatim spremi seriju. Pronađi baš tri vraćena ID-a i poveži ih s uređajima i vremenima.',
  'Promijeni drugi uređaj i jedno vrijeme u seriji. Nađi tri nova retka bez zamjene sa starom serijom.',readRows,series),
'I3.2':lab('Filtar ograničava rezultate na odabrani uređaj. Hoće li dohvat za P1 vratiti i mjerenje uređaja P2 s istom temperaturom?',
  'Na istoj bazi zabilježi dohvat za P1 kao A i dohvat za P2 kao B. Usporedi ID-ove i učitanu vezu uredaj u oba rezultata.',
  'Dodaj P2 još jedan uzorak. Ponovi oba dohvata i objasni zašto se mijenja samo jedan popis.',byDevice('P1'),byDevice('P2'),newReading('P2')),
'I3.3':lab('Uključivi raspon zadržava uzorak na obje granice. Hoće li ući uzorci pri 1000, 1500 i 2000 ms ako pripadaju različitim uređajima?',
  'Dodaj seriju pa za P1 zabilježi raspon 1000–2000 ms kao A, a prazan raspon kao B. Provjeri svaki vraćeni ID u tablici.',
  'Pomakni samo donji rub na 1001 ms. Nabroji koji su ID-ovi nestali i zašto.',series,range(1000,2000),range(3000,3500)),
'I3.4':lab('Ponovno otvaranje spremljenih bajtova SQLite baze treba sačuvati retke. Moraju li dva ista upita dati iste ID-ove?',
  'Dodaj seriju, izvedi vremenski upit i zabilježi polja raspon i prazan u pokusu A. Ponovno otvori bazu, izvedi isti upit bez novog upisa i zabilježi ga kao B.',
  'Izvezi rad kao JSON, učitaj ga i ponovi dohvat. Usporedi stvarne ID-ove i redoslijed iz oba otvaranja.',series,range(1000,2000),range(3000,3500)),
'I4.1':lab('Migracija je postupak kojim se postojeća baza usklađuje s modelom. Mijenja li sam pregled SQL-a već spremljene uređaje?',
  'Učitaj početni primjer. Pročitaj postojeće uređaje. U model.ts dodaj polje lokacija u klasu Uredaj i uz naziv u columns dodaj lokacija: { type: String, default: "škola" }. Pregledaj migraciju prije primjene.',
  'Usporedi prijedlog SQL-a i postojeće stupce. Predvidi lokaciju za stari ID i sačuvaj snimku za nastavak.',readDevices),
'I4.2':lab('Zadana vrijednost ispunjava novi stupac postojećih redaka. Koju će lokaciju dobiti stari P1, a koju novostvoreni P3?',
  'Počni s projektom iz I4.1 ili početnim primjerom s pripremljenom migracijom. Ponovno otvori bazu i zabilježi pregled migracije kao A. Primijeni migraciju, pokreni primjer koji dodaje P3 i taj rezultat zabilježi kao B.',
  'Ponovno otvori bazu. Usporedi stare ID-ove i lokacije s novim zapisom za dvorište. Provjeri je li ostao SQL za primjenu.',location,readDevices),
'I5.1':lab('Objekt učitan u memoriju je radna kopija. Što će novi dohvat pokazati između dodjele vrijednosti 28 i poziva save?',
  'Pročitaj oba spremljena mjerenja. Izmijeni radnu kopiju zapisa 1. U rezultatu usporedi kopija, pohranjeno i kontrola.',
  'U radnoj kopiji upiši drugu vrijednost i ponovno otvori bazu bez save. Pronađi izvornu vrijednost pod istim ID-om.',readRows,modify(false)),
'I5.2':lab('Spremanje preko repozitorija ažurira jedan postojeći redak. Može li se promjena na ID-u 1 vidjeti nakon ponovnog otvaranja?',
  'Izmijeni radnu kopiju, zatim ponovi uz save. Ponovno otvori bazu i usporedi dva ID-a, uključujući kontrolni zapis.',
  'Ponovi pokus s drugom vrijednošću. Dokumentiraj trajnu promjenu i nepromijenjen kontrolni redak.',modify(false),modify(true),readRows),
'I5.3':lab('Snimka projekta sadrži program i bazu. Koja dva podatka omogućuju provjeru da je ponovno učitana prava verzija?',
  'Zabilježi dva početna retka, spremi izmjenu na jednom ID-u i pregledaj oba. Izvezi JSON pa ponovno otvori spremljeni projekt.',
  'Ponovi čitanje iz uvezenog projekta bez nove izmjene. U zaključku navedi oba ID-a i obje vrijednosti koje očekuješ pri nastavku u I6.1.',readRows,modify(true)),
'I6.1':lab('JSON zapisuje decimalni broj točkom. Koji ID trebaš čitati da bi razlikovao novi zapis od starog?',
  'Za A dohvati poznati ID. Za B pošalji temperaturu kao broj, pronađi dodijeljeni ID pa ga odmah dohvati zasebnim zahtjevom.',
  'Promijeni samo temperaturu. U novom odgovoru pronađi tip i vrijednost te ponovi čitanje starog zapisa.',one,post),
'I6.2':lab('Broj 24.5 i tekst "24.5" različiti su tipovi. Koje će tijelo proći parsiranje, a koje provjeru tipa?',
  'Prije slanja svakog od tri tijela zapiši očekivanje. Pošalji broj, tekst pa nedovršen JSON. Prati broj redaka i stvarne poruke.',
  'Ispravi samo jednu pogrešku u odbijenom tijelu. Ponovno pošalji i dohvati dodijeljeni ID.',post,wrong,malformed),
'I7.1':lab('Putanja kolekcije označava sva mjerenja, a broj iza nje jedan resurs. Koji ID treba upisati nakon POST-a?',
  'Pošalji mjerenje, prepiši vraćeni ID u putanju za GET i pročitaj ga. Zamijeni ID nepostojećim, bez promjene metode.',
  'Dodaj mjerenje drugog uređaja i ponovi dohvat pomoću novog ID-a. Usporedi tijela i statuse.',post,one,unknown),
'I7.2':lab('PUT mijenja zapis na odabranoj putanji. Koja vrijednost smije biti drukčija, a koji ID mora ostati isti?',
  'Pročitaj zapise 1 i 2. Promijeni temperaturu prvog PUT-om, zatim ponovno pročitaj oba zapisa i broj redaka.',
  'Ispitaj PUT za nepoznat pozitivan ID. Provjeri je li nastao novi redak.',one,put,get('/mjerenja/2'),all),
'I7.3':lab('DELETE uklanja odabrani resurs. Kako razlikovati uspješno brisanje od ponavljanja iste naredbe?',
  'Na radnoj kopiji pročitaj ID 1. U api.ts pronađi rezultat.affected i dovrši izbor odgovora 204 ili 404. Obriši zapis i ponovi GET.',
  'Ponovi DELETE za isti ID. Usporedi status i broj redaka pri prvom i drugom brisanju.',one,del),
'I7.4':lab('Metoda i putanja zajedno određuju radnju. Na koju ćeš putanju poslati svaku poruku od nastanka do uklanjanja jednog zapisa?',
  'Stvori mjerenje. U svim pojedinačnim zahtjevima zamijeni broj iz primjera upravo vraćenim ID-om. Izvedi GET, PUT, GET, DELETE i završni GET.',
  'Ponovi cijeli slijed s drugim uređajem. Iz dnevnika izdvoji vrijednost prije izmjene, poslije izmjene i status nakon brisanja.',post,one,put,del),
'I8.1':lab('Ugovor opisuje obvezna polja i njihove tipove. Je li izostavljena jedinica ista pogreška kao broj upisan u navodnicima?',
  'Pošalji valjano tijelo, tekst umjesto broja i tijelo bez jedinice. U api.ts pronađi provjere i dopuni poruke tako da učenik iz odgovora zna koje polje ispraviti.',
  'Ponovi tri zahtjeva poslije uređivanja. Za svaki zapiši status, poruku i učinak na bazu.',post,wrong,missing),
'I8.2':lab('Uvjet vrijednost > granica odbija samo veće brojeve. Što očekuješ pri točno 85 °C?',
  'Na početnom programu ispitaj 86 °C. U api.ts promijeni gornju granicu na 85 pa ispitaj 84, 85 i 86 °C s istim uređajem i vremenom.',
  'Izvedi pokus s 85.1 °C i objasni razliku prema 85 °C koristeći izraz iz svojeg programa.',...upper),
'I8.3':lab('Status 404 označava nepoznat resurs, a 400 nevaljano tijelo. Koju pogrešku treba pokazati poznata putanja s pogrešnim tipom?',
  'Pošalji GET za nepostojeći ID i POST s tekstnom temperaturom na postojeću kolekciju. Usporedi statuse i bazu.',
  'Ispravi ID bez promjene metode, a zatim tip bez promjene putanje. Provjeri oba odgovora.',unknown,wrong,one,post),
'I8.4':lab('Odbijen upis treba ostaviti iste retke. Je li jednak broj redaka dovoljan dokaz da se sadržaj nije promijenio?',
  'Pročitaj kolekciju. Izmjenjuj valjani POST, nevaljani tip i tijelo bez jedinice. Nakon svakog ponovno dohvati kolekciju i usporedi ID-ove i vrijednosti.',
  'Ponovi nevaljani zahtjev dva puta uzastopce. Dokumentiraj sadržaj baze prije i poslije.',all,post,wrong,missing),
'I9.1':lab('Relativna vlaga izražava se u postocima od 0 do 100. Kojim će se dijelom zahtjeva razlikovati od temperature?',
  'Pošalji 65 % na /vlaga. U api.ts dodaj POST granu prije obrade /mjerenja. Obradi JSON, provjeri uređaj, jedinicu % i obje granice prije save. Vrati ID spremljenog retka.',
  'Ponovi slanje za 0, 100 i 110 %. Pronađi sve prihvaćene ID-ove i provjeri da 110 % nije dodalo redak.',humidity(65),humidity(0),humidity(100),humidity(110)),
'I9.2':lab('Isti spremnik može sadržavati više mjernih jedinica. Hoće li dohvat bez filtra u popisu vlage vratiti i temperaturu?',
  'Pošalji jedan uzorak obiju vrsta. Dodaj GET granu za /vlaga i preko repozitorija zatraži samo retke s jedinicom %. Vrati niz javnih objekata.',
  'Dodaj temperaturu za P2 pa ponovi GET /vlaga. Usporedi ID-ove i jedinice prije i poslije.',humidity(65),post,humidList,p2),
'I9.3':lab('Regresijska provjera ponavlja stare pozive nakon nadogradnje. Smije li GET /mjerenja za temperaturu vratiti uzorak s jedinicom %?',
  'Na vlastitoj kopiji izvedi temperaturni POST i GET pa iste dvije radnje za /vlaga. Provjeri tip svakog retka; ako su popisi pomiješani, dodaj filtar jedinice.',
  'Zabilježi ID novog temperaturnog uzorka. U kopiji obriši samo taj ID i potvrdi da oba popisa sadrže preostale podatke.',post,all,humidity(65),humidList),
'I10.1':lab('Povratni ID povezuje HTTP odgovor s retkom baze. Kako ćeš među dvama jednakim očitanjima pronaći baš novi zapis?',
  'Pošalji mjerenje s čvora, pronađi ID u odgovoru i odgovarajući redak u mjerenja. Provjeri vrijednost, uređaj i vrijeme.',
  'Pošalji istu vrijednost s drugog čvora. Dohvati oba ID-a i iz svakog odgovora odredi čvor.',post,write('Drugi uređaj',body(24.5,'P2',1000)),one),
'I10.2':lab('Trajno spremanje omogućuje čitanje nakon novog otvaranja. Koji podatak drugi klijent mora znati da pročita isti zapis?',
  'Pošalji mjerenje, zabilježi ID i vrijednost. Izvezi JSON. U drugoj kartici otvori istu vježbu, učitaj spremljeni projekt i pošalji GET za taj ID.',
  'Ponovno otvori bazu bez dodatnog POST-a. Usporedi ID, vrijednost, vrijeme i broj redaka s prvim čitanjem.',post,one,all),
'I11.1':lab('Ulazni DTO izdvaja dopuštena polja iz zahtjeva. Smije li čvor izabrati primarni ključ novog retka?',
  'Pošalji uzorak s vlastitim id i biljeska. Upiši koje je vrijednosti usluga primila, koje je prenijela repozitoriju i koji je ID vratila.',
  'Promijeni ponuđeni ID i bilješku. Provjeri stvarni ID u tablici i može li se zapis čitati na nametnutom ID-u.',post,publicFields,get('/mjerenja/777')),
'I11.2':lab('Izlazni DTO određuje javni oblik odgovora. Treba li klijentu prikazati internu servisnu bilješku?',
  'Usporedi GET jednog retka s tablicom. U api.ts u pojedinačnom GET-u primijeni izlaz(zapis) i ponovi isti zahtjev.',
  'Ispitaj drugi ID. Za njega usporedi javna polja s internim retkom i objasni gdje je ostala bilješka.',one,get('/mjerenja/2')),
'I11.3':lab('Isti resurs treba imati ista javna polja u objektu i kolekciji. Što se događa s dodatnim ulaznim ID-om i bilješkom?',
  'Pošalji uzorak s dva dodatna polja. Dohvati dobiveni ID pojedinačno i u kolekciji. Usporedi nazive polja i tabličnu bilješku.',
  'Ponovi s drugim uređajem. Provjeri odnosi li se pravilo na sva vraćena mjerenja.',publicFields,one,all),
'I12.1':lab('JSON objekt prepoznaješ po vitičastim zagradama, niz po uglatima. Što vraća GET kada je u kolekciji samo jedan pogodak?',
  'Na bazi s dva mjerenja usporedi pojedinačni GET i GET kolekcije. Pronađi isti ID u oba odgovora.',
  'Filtriraj na P1 i usporedi niz s jednim elementom s pojedinačnim objektom. Objasni kako ih klijent razlikuje.',one,all,interval),
'I12.2':lab('Filtar uređaja i dvije vremenske granice primjenjuju se zajedno. Hoće li P2 u sredini razdoblja proći filtar za P1?',
  'Dodaj P1 pri 2000 ms i P2 pri 1500 ms. Uz početni P1 pri 1000 ms, dohvati P1 od 1000 do 2000 ms i zapiši ID-ove s rubova.',
  'Pomakni samo donji rub na 1001 ms. Objasni svaki izostavljeni ID usporedbom s nefiltriranom kolekcijom.',write('P1 na gornjem rubu',body(24,'P1',2000)),write('P2 u prozoru',body(24,'P2',1500)),interval,all),
'I12.3':lab('Prazan niz je uspješan dohvat bez pogodaka. Koju će informaciju izgubiti klijent ako ga prikaže kao pogrešku?',
  'Izvedi pojedinačni GET, vremenski upit bez pogodaka i GET nepostojećeg ID-a. Uredi poruke prikaza klijenta i ponovi slučajeve.',
  'Dodaj još dohvat nepraznog niza. Za svaku poruku citiraj status i oblik stvarnog tijela.',one,empty,unknown,all),
'I13.1':lab('DTO prenosi provjerene vrijednosti repozitoriju. Koja veza mora postojati prije spremanja mjerenja?',
  'Prati vrijednost iz tijela POST-a kroz ulazni DTO do poziva save. Sačuvaj odgovor 201 i po vraćenom ID-u dohvati zapis.',
  'Ponovi za drugu vrijednost i vrijeme. Usporedi sva polja novog odgovora s retkom baze.',post,one,p2),
'I13.2':lab('Interval od −40 do 85 °C uključuje rubove. Koja dva od četiriju uzoraka treba odbiti?',
  'Prvo ispitaj 86 °C pa u api.ts provjeri oba uvjeta granice. Pošalji −41, −40, 85 i 86 °C. Nakon svakog upiši status i broj redaka.',
  'Ispitaj vrijednost pola stupnja ispod donjeg ruba. Objasni zašto odbijeni uzorak nema novi ID.',...[-41,-40,85,86].map(v=>write(v+' °C',body(v)))),
'I13.3':lab('Valjana jedinica i poznat uređaj dvije su zasebne provjere. Što će ostati u bazi nakon dva različita nevaljana zahtjeva?',
  'Najprije pošalji jedinicu K s P1. Odvojeno pošalji °C s P9. Ispravi samo problematično polje u svakom primjeru i ponovi.',
  'Usporedi statuse, objašnjenja i broj redaka nakon svakog pokušaja. Poveži oba uspješna upisa s njihovim ID-ovima.',unitError,deviceError,post,all),
'I14.1':lab('Cijeli tok vodi od čvora do klijenta preko usluge i baze. Koliko novih ID-ova očekuješ za dva valjana i jedno nevaljano mjerenje?',
  'Zapiši početne ID-ove. Pošalji nove uzorke P1 i P2 s različitim vremenima pa jedan nevaljani. Prati uređaj, vrijednost i novi ID kroz odgovor, tablicu i GET.',
  'Ponovi čitanje prije i poslije odbijenog pokušaja. Dokaži da se sadržaj nije promijenio.',post,p2,wrong,all),
'I14.2':lab('Prihvat projekta je ponovljiv postupak s unaprijed zadanim ishodom. Kako možeš dokazati da su dva mjerenja doista nova?',
  'U vlastitom projektu zabilježi početne ID-ove. Dodaj točno dva uzorka s vremenima 6000 i 7000 ms. Ponovno otvori bazu i dohvati isto razdoblje.',
  'Izvezi i ponovno učitaj projekt. Ponovi isključivo GET. Predaj početne i završne ID-ove, izvor API-ja, shemu i oba rezultata.',all,write('P1 pri 6000 ms',body(23,'P1',6000)),write('P2 pri 7000 ms',body(26,'P2',7000)),get('/mjerenja?od=6000&do=7000','Prihvatni raspon'))
};
