import { studyFor } from './study';
import {fourthLesson, fourthYear, type FourthLesson} from '../putanje/plan';
import { lessons, isStation } from '../dvosati/guide';
import { course as plcCourse } from '../plc/course';

export type PathId = 'iot2' | 'us2';
export const pathNames: Record<PathId, string> = { iot2: 'Internet stvari 2', us2: 'Ugradbeni sustavi 2' };
export interface Unit {
  id: string;
  title: string;
  group: string;
  outcomes: string;
  sim: number;
  work: number;
  hours: Partial<Record<PathId, string>>;
  concept: string;
  task: string;
  proof: string;
}
type Entry = [string, string, string, number, number, string, string, string, string];
function units(group: string, path: PathId | 'both', rows: Entry[]): Unit[] {
  return rows.map(([id, title, outcomes, sim, work, span, concept, task, proof]) => {
    const [iot, us] = span.split('/');
    const hours = path === 'both' ? { iot2: iot, us2: us } : { [path]: span };
    return { id, title, group, outcomes, sim, work, hours, concept, task, proof };
  });
}
export const common = [
  ...units('Korisnička sučelja', 'both', [
    [
      'Z1',
      'Dodir upravlja rasvjetom',
      'K1, K2',
      4,
      10,
      '1–12/65–76',
      'Dodirni kontroler javlja koordinate. Pravokutna zona zaslona pretvara dodir u naredbu releju.',
      'Dodirni sredinu, rub i područje izvan zone. Pomakni desni rub tako da je x = 265 unutar zone, a x = 285 izvan nje pri y = 100.',
      'Zabilježi položaj dodira i potvrđeno stanje releja u simulatoru zaslona i dodirnog kontrolera.',
    ],
    [
      'Z2',
      'Što govori niz mjerenja',
      'K2, K3',
      6,
      10,
      '13–24/77–88',
      'Vremenska serija veže svako očitanje uz trenutak mjerenja. Prazno ili fizički nemoguće očitanje treba označiti.',
      'Pokreni niz od deset uzoraka. Očitaj maksimum i pronađi nevaljan uzorak. Spusti gornju granicu valjane temperature na 60 °C i ponovi niz.',
      'Priloži graf s jedinicom, vrijeme maksimuma i objašnjenje odbačenog uzorka.',
    ],
    [
      'Z3',
      'Govorne naredbe za rasvjetu',
      'K1–K4',
      4,
      10,
      '25–35/89–99',
      'Govorno sučelje povezuje prijepis izgovora s namjerom, izlazom i povratnom porukom.',
      'Isprobaj prijepise poznatih naredbi i nepoznate upute. Dodaj sinonim „upali svjetlo” i provjeri ga unosom prijepisa.',
      'Priloži zapis simulatora: prijepis, prepoznata namjera, odgovor i stanje izlaza.',
    ],
  ]),
  ...units('Komunikacijski protokoli', 'both', [
    [
      'Z4',
      'Odabir komunikacije',
      'C1–C3',
      4,
      6,
      '36–44/100–108',
      'Domet i potrošnja ovise o pristupnoj tehnologiji. BLE za pristup web usluzi treba pristupnik.',
      'Isti paket pošalji preko Wi-Fi-ja, BLE-a i NB-IoT-a. Promijeni udaljenost te uključi i isključi pristupnik.',
      'Odaberi vezu za udaljeni plastenik. Usporedi isporuku i procjenu potrošnje modela.',
    ],
    [
      'Z5',
      'Od čvora do REST usluge',
      'C2, C3',
      8,
      12,
      '45–57/109–121',
      'REST usluga prihvaća podatke HTTP zahtjevom. Oznaka uzorka omogućuje usporedbu na svim trima mjestima.',
      'Pošalji temperaturu i vlažnost s čvora, ponovi s nevaljanom vlagom i očitaj rezultat u pregledniku.',
      'Pokaži oznaku, vrijeme, jedinice i podatke istog uzorka na čvoru, poslužitelju i klijentu.',
    ],
    [
      'Z6',
      'Vlaga tla i prekid veze',
      'C1–C3',
      8,
      12,
      '58–70/122–134',
      'Dvije referentne točke povezuju sirovo očitanje senzora tla s relativnom vlagom. Lokalni izlaz može raditi i bez veze.',
      'Promijeni sirovo očitanje od mokrog do suhog. Prekini prijenos, izazovi alarm i vrati vezu.',
      'Zabilježi lokalni alarm za vrijeme prekida i prvi novi uzorak nakon oporavka.',
    ],
  ]),
];
export const webUnits = [
  ...units('Objektno-relacijsko mapiranje', 'iot2', [
    [
      'I1',
      'Klasa uređaja i mjerenja',
      'O1',
      4,
      4,
      '71–78',
      'Klasa opisuje oblik objekta. Mapiranje povezuje svojstva objekta sa stupcima tablice.',
      'U pokusu ORM-a stvori treći uređaj te mjerenja dvaju različitih uređaja. Usporedi objekte s recima.',
      'U tablici pokaži kojim uređajima pripadaju izmjerene vrijednosti.',
    ],
    [
      'I2',
      'Ključevi i veza jedan prema više',
      'O1, O2',
      6,
      8,
      '79–90',
      'Primarni ključ označava jedan redak. Strani ključ povezuje svako mjerenje s postojećim uređajem.',
      'Pregledaj strani ključ. Pokušaj spremiti mjerenje nepostojećeg uređaja kroz ORM. Mapiraj naziv svojstva na novi stupac.',
      'Priloži shemu i poruku o odbijenom upisu. Usporedi broj redaka prije i poslije.',
    ],
    [
      'I3',
      'Upis i dohvat povezanih objekata',
      'O3',
      8,
      11,
      '91–104',
      'Repozitorij sprema i čita objekte. Uvjet odabira izdvaja uređaj i vremensko razdoblje.',
      'Spremi tri uzorka za dva uređaja. Dohvati jedan uređaj s mjerenjima, vremenski raspon i prazan rezultat. Vrati objekt s poljima uredaj (oznaka uređaja), od i do (vrijeme u ms), raspon (niz zapisa s id) i prazan (rezultat upita za vrijeme bez mjerenja).',
      'Nakon ponovnog otvaranja ponovi dohvat i usporedi identifikatore.',
    ],
    [
      'I4',
      'Promjena modela i migracija',
      'O4',
      4,
      5,
      '105–112',
      'Migracija usklađuje postojeće tablice s novim modelom uz očuvanje podataka.',
      'Spremi početno mjerenje. U model uređaja dodaj polje lokacija tipa String s početnom vrijednošću. Pregledaj pa primijeni migraciju.',
      'Usporedi shemu i isti redak prije i poslije promjene.',
    ],
    [
      'I5',
      'Trajna izmjena objekta',
      'O1–O5',
      6,
      8,
      '113–121',
      'Izmjena objekta iz memorije postaje trajna nakon spremanja preko njegova repozitorija.',
      'Učitaj jedan od dva spremljena objekta, promijeni vrijednost i spremi ga kroz ORM.',
      'Ponovno otvori bazu. Usporedi izmijenjeni redak s drugim, očuvanim retkom.',
    ],
  ]),
  ...units('Izrada web API-ja', 'iot2', [
    [
      'I6',
      'Zahtjev, odgovor i JSON',
      'A1, A2',
      4,
      6,
      '122–131',
      'HTTP prenosi poruku, a JSON razlikuje broj od teksta u navodnicima.',
      'Usporedi POST s brojem 24.5, tekstom "24.5" i nepotpunim JSON-om. Dohvati valjani zapis.',
      'Priloži tri tijela zahtjeva i stvarne statuse svojeg API-ja.',
    ],
    [
      'I7',
      'Krajnje točke i HTTP metode',
      'A1, A2, A4',
      8,
      10,
      '132–145',
      'Ista putanja predstavlja resurs. Metoda određuje čitanje, stvaranje, izmjenu ili brisanje.',
      'Dovrši obradu DELETE. Na istom zapisu izvedi POST, GET, PUT i DELETE, zatim ponovi GET.',
      'Pokaži promijenjenu vrijednost, status 204 i završni status 404.',
    ],
    [
      'I8',
      'Provjera i obrada pogrešaka',
      'A1–A4',
      8,
      10,
      '146–159',
      'Ugovor API-ja određuje dopuštene tipove, raspone i odgovor kada resurs nedostaje.',
      'Uredi granicu 85 °C. Usporedi prihvaćeno mjerenje, pogrešan tip, previsoku temperaturu i nepoznati resurs.',
      'Priloži očekivane i opažene statuse te broj redaka nakon odbijanja.',
    ],
    [
      'I9',
      'Samostalni API za vlagu',
      'A1–A4',
      6,
      10,
      '160–172',
      'Novom senzoru treba zasebna putanja, jedinica i raspon dopuštenih podataka.',
      'Dodaj POST /vlaga i GET /vlaga za postotke od 0 do 100. Temperaturne rute moraju i dalje raditi.',
      'Dokaži prihvat 65 %, odbijanje 110 % i dohvat samo mjerenja vlage.',
    ],
  ]),
  ...units('Pristup bazi iz web API-ja', 'iot2', [
    [
      'I10',
      'Poveži API s bazom',
      'B1',
      4,
      7,
      '173–182',
      'Veza na bazu omogućuje dvama odvojenim pozivima pristup istom trajnom zapisu.',
      'Pošalji mjerenje s čvora. Zabilježi vraćeni ID, ponovno otvori bazu i ručno pozovi GET za taj ID.',
      'Usporedi vrijednost i identifikator iz oba odgovora.',
    ],
    [
      'I11',
      'Ulazni i izlazni DTO',
      'B2',
      6,
      8,
      '183–194',
      'DTO opisuje podatke koje razmjenjuju uređaj i klijent. Interna bilješka pripada bazi.',
      'Uredi pojedinačni GET tako da koristi izlazni DTO. Pokušaj poslati vlastiti ID i servisnu bilješku.',
      'Usporedi stupce tablice s javnim odgovorom i pokaži tko je dodijelio ID.',
    ],
    [
      'I12',
      'Dohvat i pretvorba u JSON',
      'B1–B3',
      6,
      7,
      '195–204',
      'Parametri upita odabiru dio serije. Klijent treba dobiti niz i kada upit nema rezultata.',
      'Spremi mjerenja dvaju uređaja. Zadaj /mjerenja?uredaj=P1&od=1000&do=2000 te raspon bez podataka.',
      'Usporedi jedan objekt, izdvojeni niz i prazan niz.',
    ],
    [
      'I13',
      'Prihvat, provjera i upis',
      'B1–B4',
      6,
      8,
      '205–216',
      'Ulazni DTO okuplja primljena polja. Usluga ih provjerava prije spremanja. Status 201 označava novostvoreni zapis.',
      'Uredi validaciju temperature prema rasponu −40 do 85 °C. Ispitaj granične vrijednosti, krivu jedinicu i nepoznat uređaj.',
      'Valjani redak dohvati prema ID-u. Pri odbijenom upisu broj redaka mora ostati isti.',
    ],
    [
      'I14',
      'Završna postaja plastenika',
      'B1–B4',
      4,
      6,
      '217–224',
      'Identitet uređaja, vrijeme i identifikator zapisa povezuju očitanje sa spremljenim mjerenjem.',
      'Pošalji dva različita valjana mjerenja s dvaju čvorova i jedno nevaljano. Ponovno otvori bazu pa zadaj vremenski filtar.',
      'Predaj izvor API-ja, shemu, zahtjeve i rezultat koji objašnjava zašto su sačuvana upravo dva nova mjerenja.',
    ],
  ]),
];
export const embedded = [
  ...units('Mikroupravljači', 'us2', [
    [
      'U1',
      'Skaliranje ulaza i upravljanje izlazom',
      'M1, M4',
      4,
      8,
      '1–14',
      'ADC pretvara napon u broj. Skaliranje pretvara broj u fizičku veličinu i ograničava izlaz.',
      'Ispitaj 0, 2048 i 4095 te vrijednost izvan radnog raspona. Uredi skaliranje i granice izlaza.',
      'Priloži sirov ulaz, napon i izlaz za sve četiri točke.',
    ],
    [
      'U2',
      'Stanja i vremenski brojač',
      'M2, M3',
      4,
      6,
      '15–22',
      'Brojač prihvaćenih bridova razlikuje novi pritisak od titranja. Virtualni sat daje razmak u milisekundama.',
      'Zadaj vrijeme uklanjanja titranja. Pokreni poznati niz i usporedi broj prihvaćenih pritisaka i njihov razmak.',
      'Priloži vremenski trag i obrazloži toleranciju.',
    ],
    [
      'U3',
      'Model kontrole pristupa',
      'M1–M4',
      4,
      8,
      '23–32',
      'Dozvola povezuje prepoznatu oznaku, rok i izlaz. Zaključani i otključani položaj predstavljaju dva stanja serva.',
      'Isprobaj važeću, nepoznatu i isteklu oznaku. Promijeni trajanje dozvole te provjeri ponovno zaključavanje.',
      'Priloži trag stanja brave i položaja virtualnog serva, uključujući ponovno zaključavanje.',
    ],
  ]),
  ...units('Sigurnost ugradbenih sustava', 'us2', [
    [
      'U4',
      'Model i plan zaštite',
      'S1, S3',
      2,
      3,
      '135–144',
      'Plan zaštite povezuje imovinu, moguću posljedicu, mjeru i postupak provjere.',
      'Na modelu ispitaj tri slučaja: nedostaje identitet, čitatelj želi upravljati i veza nema potvrđeno povjerenje.',
      'Za svaki slučaj zapiši posljedicu, odabranu mjeru i dokaz. Obrazloži prioritet.',
    ],
    [
      'U5',
      'Identitet, ovlasti i zaštićena veza',
      'S2–S4',
      4,
      7,
      '145–156',
      'Pouzdana veza i ovlast korisnika zasebni su uvjeti. Čitatelj smije očitati stanje, a upravitelj zadati izlaz.',
      'U modelu ispitaj uloge i uvjet povjerenja u certifikat. Provjeri dopušteno očitanje i odbijenu naredbu.',
      'Priloži matricu dozvola, trag odluka modela povjerenja u certifikat i promjene izlaza; ne izvodi se stvarna TLS veza.',
    ],
    [
      'U6',
      'Provjera učinka zaštitnih mjera',
      'S1–S5',
      6,
      10,
      '157–170',
      'Učinak mjere mjeri se ponavljanjem jednakih zahtjeva prije i poslije izmjene politike.',
      'Pokreni početni niz, primijeni pravila povjerenja i ovlasti pa opet pokreni isti niz.',
      'Usporedi oba dnevnika i provjeri da ovlašteni upravitelj i dalje uključuje izlaz.',
    ],
  ]),
  ...units('Primjena ugradbenih sustava', 'us2', [
    [
      'U7',
      'Specifikacija rasvjete',
      'A1, A4',
      2,
      6,
      '171–186',
      'Kriterij prihvata navodi konkretan ulaz, očekivani izlaz i dopušteno kašnjenje.',
      'Odaberi učionicu ili skladište. Zadaj prag osvijetljenosti, uvjet prisutnosti i ručno upravljanje.',
      'Zapiši tri mjerljiva kriterija prihvata i provjeri ih na modelu.',
    ],
    [
      'U8',
      'Izrada i integracija prototipa',
      'A1, A2',
      6,
      14,
      '187–206',
      'Prototip povezuje ulaze osvjetljenja i prisutnosti, upravljački program i rasvjetu.',
      'Provjeri svaki ulaz zasebno, zatim automatsko i ručno upravljanje u cijelom sklopu.',
      'Priloži program i trag virtualnog prototipa za automatski, ručni i granični slučaj.',
    ],
    [
      'U9',
      'Mjerenje i optimizacija',
      'A1–A4',
      6,
      12,
      '207–224',
      'Histereza ima različite pragove uključenja i isključenja. Time može smanjiti preklapanje oko praga.',
      'Isti niz osvjetljenja pokreni prije i poslije promjene histereze. Usporedi broj preklapanja i odziv.',
      'Priloži oba traga te obrazloži kompromis između stabilnosti i brzine odziva.',
    ],
  ]),
];
export const byId = new Map([...common, ...webUnits, ...embedded].map((unit) => [unit.id, unit]));
export const courses: Record<PathId, Unit[]> = {
  iot2: [...common, ...webUnits],
  us2: [...embedded.slice(0, 3), ...common, ...embedded.slice(3)],
};
// A dvosat is part of its parent topic's hours. Keep it out of course-hour totals.
export const humidityUnit: Unit = {
  ...byId.get('Z5')!, id: 'Z5.3', title: 'Što se događa s neprihvatljivom vlagom?',
  sim: 2, work: 2,
  concept: 'Relativnu vlagu izražavamo u postocima. Mjerenje pratimo od čvora do zapisa na poslužitelju.',
  task: 'Predvidi odgovor i broj zapisa, pošalji uzorke te ponovno dohvati ranije prihvaćeni uzorak.',
  proof: 'Dnevnik zahtjeva s predviđanjima, odgovorima, brojem zapisa i zaključkom o ranijem uzorku.',
};
export const topicUnits = (path: PathId) => courses[path].flatMap(u => {
  const children: Unit[] = Object.keys(lessons).filter(isStation).filter(id=>id.startsWith(u.id+'.')).map(id=>({
    ...u,id,title:lessons[id].title,task:lessons[id].task,proof:lessons[id].proof,sim:2,work:2
  }));
  if(u.id==='Z5')children.push(humidityUnit);
  return [u,...children.sort((a,b)=>a.id.localeCompare(b.id))];
});
function annualUnit(path:PathId,l:FourthLesson):Unit {
 const id=l.id;
 const topic=byId.get(l.first),other=byId.get(l.second);
 const touchConcepts: Record<string, string> = {
   'Z1.3': 'SPI prenosi naredbe i podatke. Svaki sklop ima svoj vod CS kojim ga upravljač odabire.',
   'PLC12': 'PLC na početku ciklusa očitava ulaz u procesnu sliku. Impuls detektora može početi i završiti između dvaju očitanja.',
   'U8.6': 'Regulator prima vrijednost osvijetljenosti i stanje prisutnosti. Odluka može ovisiti o tome kada obrađuje ulaze iz istog trenutka.',
   'Z1.4': 'Digitalizator mjeri položaj dodira sirovim brojevima. Kalibracijom ih preslikavaš u piksele zaslona. Referentne točke služe podešavanju, a kontrolne točke služe provjeri.',
 };
 return {id,title:l.title,group:l.kind==='postaja'?'Školska postaja':l.kind==='plc'?'Programirljivi logički upravljači':topic!.group,
   outcomes:l.outcomes || [...new Set([topic?.outcomes,other?.outcomes].filter(Boolean))].join(' · ')||'PLC panel R4',
   sim:l.kind==='postaja'?0:2,work:2,hours:{[path]:String(l[path])},concept:touchConcepts[id]??topic?.concept??'Pokus na školskom PLC panelu prema radnom nalogu.',
   task:l.task,proof:l.proof} satisfies Unit;
}
const schoolUnits = (path:PathId) => {
  const topics = topicUnits(path);
  const known = new Set(topics.map(u=>u.id));
  return [...topics, ...fourthYear(path).filter(l=>(l.kind!=='plc'||/^PLC1[1-5]$/.test(l.id))&&!known.has(l.id)).map(l=>annualUnit(path,l))].map(unit => {
    const guide = studyFor(path, unit.id);
    // Keep published definitions and rubrics unchanged. New catalogues and reports use the same brief as the learner.
    return guide && (guide.task || guide.proof) ? {...unit, task: guide.task ?? unit.task, proof: guide.proof ?? unit.proof} : unit;
  });
};
const catalog = {iot2: schoolUnits('iot2'), us2: schoolUnits('us2')};
// Archived definitions stay resolvable for frozen school documents and rubrics.
export const assignableUnits = (path:PathId) => catalog[path];
export const activeAssignableUnits = (path:PathId) =>
  assignableUnits(path).filter(u => fourthLesson(path,u.id)?.kind !== 'postaja');
export function pathUnit(path:PathId,id:string) {
  const existing=catalog[path].find(u=>u.id===id);
  if(existing)return existing;
  const lesson=fourthLesson(path,id);
  if(lesson?.kind==='postaja')return annualUnit(path,lesson);
}
export const plcRequired = ['PLC01', 'PLC02', 'PLC03', 'PLC04', 'PLC05', 'PLC10'];
export const plcLessons = plcCourse;
export function pathUrl(path: PathId, id?: string) {
  const p = new URLSearchParams({ putanja: path });
  if (id) p.set('vjezba', id);
  return '?' + p.toString();
}
