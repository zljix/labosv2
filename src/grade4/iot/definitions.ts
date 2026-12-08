import original from './lessons.json';
import embedded from './embeddedCards.json';
const lessons={...original,...embedded};

export type WorkshopId = keyof typeof lessons;
export const isWorkshop = (id: string): id is WorkshopId => Object.hasOwn(lessons, id);
export const workshopLesson = (id: WorkshopId) => lessons[id];
export type Slot = 'A' | 'B' | 'N';
export type Row = { label: string; input: string; value: string; group: 0 | 1 | 2; pass: boolean };
export type RowView = Pick<Row, 'label' | 'input' | 'value'>;
export function show(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value) ?? '—';
}
export function line(label: string, input: unknown, value: unknown, expected?: unknown, group: 0 | 1 | 2 = 0): Row {
  return {label, input:show(input), value:show(value), group, pass:group === 0 || show(value) === show(expected)};
}
type Definition = { example: string; question: string; initial: string; hint: string; choices?: string[] };
function field(example: string, question: string, choices: string[], hint: string): Definition {
  return {example,question,initial:choices[0],choices,hint};
}
function code(example: string, question: string, initial: string, hint: string): Definition {
  return {example,question,initial,hint};
}

export const definitions: Record<WorkshopId,Definition> = {
  'U1.3': field(embedded['U1.3'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U1.3'].choices, embedded['U1.3'].proof),
  'U1.4': field(embedded['U1.4'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U1.4'].choices, embedded['U1.4'].proof),
  'U2.3': field(embedded['U2.3'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U2.3'].choices, embedded['U2.3'].proof),
  'U3.3': field(embedded['U3.3'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U3.3'].choices, embedded['U3.3'].proof),
  'U3.4': field(embedded['U3.4'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U3.4'].choices, embedded['U3.4'].proof),
  'U5.3': field(embedded['U5.3'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U5.3'].choices, embedded['U5.3'].proof),
  'U6.4': field(embedded['U6.4'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U6.4'].choices, embedded['U6.4'].proof),
  'U6.5': field(embedded['U6.5'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U6.5'].choices, embedded['U6.5'].proof),
  'U7.2': field(embedded['U7.2'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U7.2'].choices, embedded['U7.2'].proof),
  'U7.3': field(embedded['U7.3'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U7.3'].choices, embedded['U7.3'].proof),
  'U8.4': field(embedded['U8.4'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U8.4'].choices, embedded['U8.4'].proof),
  'U8.5': field(embedded['U8.5'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U8.5'].choices, embedded['U8.5'].proof),
  'U8.7': field(embedded['U8.7'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U8.7'].choices, embedded['U8.7'].proof),
  'U9.4': field(embedded['U9.4'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U9.4'].choices, embedded['U9.4'].proof),
  'U9.5': field(embedded['U9.5'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U9.5'].choices, embedded['U9.5'].proof),
  'U9.6': field(embedded['U9.6'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['U9.6'].choices, embedded['U9.6'].proof),
  'PLC11': field(embedded['PLC11'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['PLC11'].choices, embedded['PLC11'].proof),
  'PLC13': field(embedded['PLC13'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['PLC13'].choices, embedded['PLC13'].proof),
  'PLC14': field(embedded['PLC14'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['PLC14'].choices, embedded['PLC14'].proof),
  'PLC15': field(embedded['PLC15'].example, 'Koliko odstupanja od očekivanih izlaza nastaje u početnom pokusu?', embedded['PLC15'].choices, embedded['PLC15'].proof),
  'Z1.5': field('Ako prst ostane na tipki tri uzorka, upravljač koji reagira na svaki uzorak preklopit će relej tri puta. Valjana gesta počinje i završava unutar iste tipke.', 'Koliko naredbi nastaje pri prvom držanju?', ['Svaki uzorak u zoni','Početak pritiska','Otpuštanje u početnoj zoni'], 'Odaberi trenutak u kojem gesta smije postati naredba.'),
  'Z2.4': field('Zajednički impuls na satovima pokazuje 8 i 11 s. Drugi sat žuri 3 s. Njegov zapis u 15 s pripada zajedničkom trenutku 12 s.', 'Koliko sekundi razmaka ostaje između prvih impulsa na prikazu?', ['Bez korekcije','Dodaj izmjereni pomak','Oduzmi izmjereni pomak'], 'Promijeni preslikavanje drugoga sata. Izvorna vremena ostaju uz uzorke.'),
  'Z2.5': field('Između 3 i 7 s zadnja temperatura iznosi 35 °C, pa prekoračenje traje 4 s. Posljednjem uzorku ne pripisujemo trajanje izvan promatranog intervala.', 'Koji postotak prekoračenja pokazuje početno brojilo?', ['Udio uzoraka','Udio vremena'], 'Odaberi što je nazivnik udjela. Prag je strogo iznad 30 °C.'),
  'Z3.3': field('Poznati prijepis s pouzdanošću 0,74 pri pragu 0,75 traži ponavljanje. Stvarna namjera služi za provjeru posljedice.', 'Koliko se neželjenih naredbi izvrši?', ['0.60','0.70','0.80','0.90'], 'Odaberi prag. Jednakost s pragom dopušta poznatu naredbu.'),
  'Z3.4': field('Ako senzor javi svjetlo u 900 ms, sučelje smije tada potvrditi izvršenje. Zaprimanje naredbe vidljivo je od 0 ms.', 'U koliko slučajeva potvrda prethodi opaženom uključenju ili ga nema?', ['Potvrdi primitkom naredbe','Potvrdi očitanjem senzora'], 'Rok za potvrdu stanja iznosi 2000 ms.'),
  'Z4.3': field('Pokušaj vrijedi i kada se paket izgubi. Uz tri pokušaja od 4 mJ i dvije isporuke energija po isporuci iznosi 6 mJ.', 'Koliko je paketa isporučeno?', ['Wi-Fi','BLE','NB-IoT'], 'Nastavni profili dosega i energije po pokušaju su Wi-Fi 80 m / 18 mJ, BLE 15 m / 2 mJ i NB-IoT 2000 m / 9 mJ.'),
  'Z5.5': field('Ključ P2 / U9 označava isti uzorak i kad se ponovi slanje. Drugi uzorak jednake vrijednosti ima vlastitu oznaku.', 'Koliko redaka postojeći program spremi nakon trećeg pokušaja?', ['Svaki pokušaj je nov','Ista vrijednost','Isti čvor i oznaka uzorka'], 'Odaberi po čemu usluga prepoznaje ponavljanje.'),
  'Z5.6': field('Poslužitelj mijenja oznaku ETag pri izmjeni zapisa. Kod 304 znači da klijent može ponovno prikazati svoju pohranjenu kopiju.', 'Koliko se tijela preuzme u dva ponovna čitanja drugog klijenta?', ['Običan GET','GET uz If-None-Match'], 'Odaberi šalje li klijent svoju zadnju oznaku pri provjeri.'),
  'Z6.5': field('Za 98, 102 i 400 medijan je 102. Pogreška između prikazanih 47 % i poznatih 50 % iznosi 3 postotna boda.', 'Koliko iznosi apsolutna pogreška u postotnim bodovima, zaokružena na dvije decimale?', ['Aritmetička sredina','Medijan'], 'Istu procjenu primijeni na mokru i na suhu referencu.'),
  'I2.4': code('Uređaj s postojećim mjerenjima ima strane ključeve. Oznaka aktivan određuje može li se birati za nove radove. Povijest i dalje navodi isti uređaj.', 'Koliko se uređaja pojavljuje na popisu aktivnih nakon pokušaja?', 'try {\n  await uredaji.delete(ulaz.id);\n} catch {\n  // Baza je sačuvala vezana mjerenja.\n}', 'Svojstvo aktivan mapirano je na stupac. Umjesto brisanja ažuriraj ga na false za ulaz.id.'),
  'I3.5': code('Ako se stranica završava zapisom (t = 6, ID = 9), sljedeći smije imati t = 6 uz ID veći od 9. Oba polja sudjeluju u poretku.', 'Koliko ID-eva nedostaje nakon prolaska svih stranica?', 'return svi.filter(r => r.vrijeme > zadnji.vrijeme).slice(0, 2);', 'svi je uređen po vremenu pa po ID-u. Uvjet nastavka dopuni za jednake vremenske oznake.'),
  'I4.3': code('Novi stupac zona u kopiji dobiva zadanu vrijednost „nepoznato”. Ako je P7 na karti u zoni Jug, ažurira se samo P7. Vezu s njegovim postojećim mjerenjima čuva ključ.', 'Koliko starih mjerenja prvi zonski filtar pronalazi?', '// Svi uređaji još imaju zadanu zonu.\nreturn await uredaji.find();', 'ulaz.karta sadrži parove [id, zona]. Prođi kroz njih i ažuriraj svojstvo zona pripadnog uređaja.'),
  'I5.4': code('Ako prekid uslijedi između dviju zasebnih pohrana, prva je već trajna. U transakciji iznimka poništava cijeli niz operacija.', 'Koliko se vrijednosti promijeni nakon prekida?', 'await ispravci(baza.manager);', 'Funkcija ispravci prima TypeORM EntityManager. Pokreni je u jednoj baza.transaction transakciji.'),
  'I6.3': code('Isti put na različitim virtualnim poslužiteljima označava različite baze. Dozvoljen odgovor sadržava i oznaku okruženja.', 'U kojem se okruženju pojavljuje poslani uzorak?', 'return "pokusno";', 'Vrati odredište klijenta „radno” ili „pokusno”. U zapisniku provjeri oznaku baze uz vraćeni ID.'),
  'I7.5': code('Klijenti čitaju inačicu 3. Nakon prvog PUT-a stanje je u inačici 4. Sljedeći PUT sa zaglavljem If-Match: 3 mora dobiti 412.', 'Koji status dobije drugi klijent pri prvom pokušaju?', 'return true;', 'U funkciji smijeUpisati usporedi poslanu i aktualnu inačicu, dostupne kao poslano i aktualno.'),
  'I8.5': code('Provjera statusa 201 ne otkriva odgovor u kojem je broj pretvoren u tekst. Ako se uz status ispita i typeof, pogreška postaje vidljiva.', 'Koliko neispravnih usluga prolazi početni skup?', 'return sredina.status === 201;', 'Provjeri i granica.status te typeof sredina.tijelo.vrijednost. Pravilan ugovor uključuje gornju granicu.'),
  'I9.4': code('Jedan hPa iznosi 100 Pa. Za zapis od 98500 Pa u kanonskom prikazu očekuje se 985 hPa.', 'Koji broj prvi senzor nakon početne obrade spremi kao hPa?', 'return vrijednost;', 'Vrati broj u hPa za „Pa” i „hPa”. Za svaku drugu jedinicu vrati null.'),
  'I9.5': code('Stari klijent čita zapis.vrijednost. Noviji čita zapis.vrijednost.broj i zapis.vrijednost.jedinica. ID mjerenja je isti u oba odgovora.', 'Koliko od dva klijenta može prikazati prvi zapis?', 'return {id: redak.id, vrijednost: {broj: redak.vrijednost, jedinica: redak.jedinica}};', 'Za verziju 1 vrati broj u polju vrijednost. Za verziju 2 zadrži novi objekt.'),
  'I10.3': code('Odgovor 201 znači da drugi klijent može pročitati zapis i nakon prekida napajanja. Trenutak potvrde mora slijediti dovršeni upis.', 'Koliko potvrđenih ID-eva nedostaje nakon prekida odmah iza potvrde?', 'return ["potvrdi", "spremi"];', 'Poredaj korake „spremi” i „potvrdi”. Simulator može ugasiti proces između njih.'),
  'I11.4': code('UTC oznaka Z označava zajednički trenutak. Klijenti s pomacima +1 i +2 sata smiju ga različito prikazati, ali moraju obnoviti iste milisekunde.', 'Koliko sekundi razlike nastaje između dvaju rekonstruiranih trenutaka?', 'return new Date(ms).toISOString().slice(0, -1);', 'Vrati ISO vrijeme s oznakom vremenske zone. Isti se DTO primjenjuje na pojedinačno i skupno čitanje.'),
  'I12.4': code('Izvještaj završava s najvećim ID-em 8. Redak ID 9 može pripadati istom starom vremenskom intervalu iako je stigao kasnije.', 'Koliko naknadnih redaka ulazi u ponovljeni zaključeni izvještaj?', 'return retci;', 'Ako je granica zadana, filtriraj po id <= granica. Svježi izvještaj dobiva null.'),
  'I13.4': code('Stavka s indeksom 1 može biti odbijena. Prethodna i sljedeća valjana stavka mogu dobiti svoje ID-eve. Indeks označava položaj u paketu.', 'Koliko stavki dobiva trajni ID u prvom poretku?', 'for (const [indeks, stavka] of paket.entries()) {\n  const rezultat = await obradi(indeks, stavka);\n  ishodi.push(rezultat);\n  if (rezultat.greska) break;\n}', 'Nastavi i nakon pojedinačnog odbijanja. U rezultate upiši odluku sa stvarnim ulaznim indeksom.'),
  'I14.3': code('Nova smjena raspolaže samo izvezenim paketom. Za prihvat trebaju joj shema, početni skup, program usluge i izvršiv slijed zahtjeva.', 'Koliko prihvaćenih ID-eva druga smjena može pročitati iz početnog paketa?', 'return {program};', 'Izvezi i dostupne sastavnice shema, pocetak i zahtjevi. Druga sesija otvara novu bazu i koristi samo taj paket.'),
};
