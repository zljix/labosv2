// The place and the signal path are shared by lessons that use the same equipment.
const illustrations = {
  plastenik: 'Senzor zraka i sonda u tlu kraj biljaka u plasteniku.',
  posluzitelj: 'Računalo i lokalni poslužitelj uz plastenik u školskom praktikumu.',
  ucionica: 'Učenica u učionici sa stropnom rasvjetom i senzorom prisutnosti.',
  dodir: 'Prst na dodirnom zaslonu pored stolne svjetiljke.',
  vrata: 'Kartica ispred čitača na vratima školske radionice.',
  'analogni-ulaz': 'Okretni potenciometar, svjetleća dioda i mjerni instrument na stolu.',
  tipkalo: 'Tipkalo i elektronički brojač na školskom stolu.',
  plc: 'Kutije na pokretnoj traci uz senzor predmeta i upravljački ormar.',
  veza: 'Mjerni čvor uz plastenik, pristupnik na ulazu i školska zgrada u pozadini.',
};
const changedPictures: Partial<Record<keyof typeof illustrations, [string, string]>> = {
  plastenik: ['plastenik-suho', 'Suho tlo uz sondu u plasteniku.'],
  ucionica: ['ucionica-ugasena', 'Učenica je u učionici, stropna rasvjeta je ugašena.'],
  dodir: ['dodir-ugasena', 'Zaslon je aktivan, stolna svjetiljka je ugašena.'],
  vrata: ['vrata-otkljucana', 'Nakon otključavanja učenik može otvoriti vrata radionice.'],
  'analogni-ulaz': ['analogni-ulaz-ugasen', 'Svjetleća dioda na radnom stolu je ugašena.'],
  tipkalo: ['tipkalo-pritisnuto', 'Učenik drži tipkalo pritisnuto.'],
};
type ImageId = keyof typeof illustrations;
export interface Place {
  image: ImageId;
  title: string;
  story: string;
}
const place = (image: ImageId, title: string, story: string): Place => ({ image, title, story });
const lighting = place(
  'ucionica',
  'Rasvjeta školske učionice',
  'Učenik ulazi u prostoriju. Osjetilo mjeri osvijetljenost, drugi ulaz javlja prisutnost, a program odlučuje hoće li relej uključiti svjetiljku.',
);
const policy = place(
  'ucionica',
  'Tko upravlja rasvjetom učionice?',
  'Na školskom tabletu jedan korisnik čita stanje, a drugi želi uključiti rasvjetu. Upravljačka jedinica provjerava zahtjev prije promjene releja.',
);
const dataRoom = (title: string, story: string) => place('posluzitelj', title, story);
const topics: Record<string, Place> = {
  Z1: place(
    'dodir',
    'Dodirni prekidač kraj radnog stola',
    'Učenik dodirom zaslona upravlja stolnom svjetiljkom. Digitalizator očita mjesto dodira, a program odlučuje treba li promijeniti stanje releja.',
  ),
  Z2: place(
    'plastenik',
    'Temperaturna postaja u plasteniku',
    'Senzor prati zagrijavanje zraka oko sadnica. Svaki uzorak ima vrijeme očitanja. Na računalu se iz prihvaćenih uzoraka crta graf.',
  ),
  Z3: place(
    'ucionica',
    'Glasovni prekidač u učionici',
    'Učenik izgovara naredbu za svjetlo. Program iz prijepisa određuje namjeru, upravlja relejem i vraća odgovor korisniku.',
  ),
  Z4: place(
    'veza',
    'Može li mjerenje stići iz plastenika u školu?',
    'Isti paket polazi sa senzora kraj sadnica. Udaljenost, vrsta veze i dostupnost pristupnika određuju može li ga školski poslužitelj primiti.',
  ),
  Z5: place(
    'posluzitelj',
    'Od senzora do zaslona dežurnog učenika',
    'Čvor šalje mjerenje u školsku uslugu. Dodijeljena oznaka razlikuje uzorke. Učenik na drugom računalu pomoću te oznake provjerava što je spremljeno.',
  ),
  Z6: place(
    'plastenik',
    'Alarm uz gredicu u plasteniku',
    'Sonda očitava tlo uz korijen. Čvor izračunava vlagu i lokalno uključuje alarm. Preglednik u školi može prikazati samo ono što je primio.',
  ),
  I1: dataRoom(
    'Popis mjernih postaja',
    'P1 je čvor u plasteniku, a P2 u učionici. Kad škola doda čvor P3, mora mu spremiti oznaku i naziv kako bi mogla prepoznati njegova buduća mjerenja.',
  ),
  I2: dataRoom(
    'Čije je očitanje na ekranu?',
    'Dva senzora mogu u isto vrijeme izmjeriti istu temperaturu. U bazi ključ uređaja povezuje svako očitanje s mjestom na kojem je nastalo.',
  ),
  I3: dataRoom(
    'Dnevnik mjerenja školskog vrta',
    'Dežurni učenik traži što je jedan čvor izmjerio u određenom razdoblju. Program čita retke iz baze i vraća uređaj, vrijeme i vrijednost koji odgovaraju upitu.',
  ),
  I4: dataRoom(
    'Nova lokacija za postojeće uređaje',
    'Škola želi u bazi upisati i mjesto postavljanja svakog čvora. Prati kako izmjena modela postaje izmjena tablice i gdje su nakon toga ranija očitanja.',
  ),
  I5: dataRoom(
    'Ispravak mjerenja nakon provjere senzora',
    'Učenik mijenja podatak u radnoj kopiji. Drugi učenik kasnije otvara bazu i provjerava vidi li tu promjenu na istom zapisu.',
  ),
  I6: dataRoom(
    'Prvo mjerenje poslano školskom poslužitelju',
    'Čvor šalje temperaturu zapisanu u JSON-u. Usluga čita tijelo zahtjeva, odgovara čvoru i prema svojem programu sprema mjerenje.',
  ),
  I7: dataRoom(
    'Životni ciklus očitanja plastenika',
    'Učenik pregledava, ispravlja i uklanja pokusno mjerenje. Putanja s ID-em određuje točan zapis, a HTTP metoda određuje radnju.',
  ),
  I8: dataRoom(
    'Provjera podataka na ulazu u dnevnik',
    'Senzor može poslati pogrešan tip ili nemoguće očitanje. Usporedi odgovor usluge s brojem spremljenih redaka nakon svakog zahtjeva.',
  ),
  I9: dataRoom(
    'Drugi senzor na istoj postaji',
    'Postaja uz temperaturu počinje pratiti vlagu zraka. Klijent mora razlikovati očitanje u postocima od temperature u stupnjevima Celzija.',
  ),
  I10: dataRoom(
    'Dva klijenta, jedna školska baza',
    'Čvor šalje mjerenje s gredice. Drugi učenik u pregledniku traži isti ID u bazi i provjerava može li ga pročitati nakon ponovnog otvaranja.',
  ),
  I11: dataRoom(
    'Što čvor šalje, a što učenik smije vidjeti?',
    'U bazi postoji interna bilješka. Oblik poruke određuje koja polja čvor smije poslati i koja će se od spremljenih polja vratiti klijentu.',
  ),
  I12: dataRoom(
    'Prozor nad mjerenjima plastenika',
    'Učenik bira jedan ID ili razdoblje mjerenja. Preglednik mora smisleno prikazati jedno očitanje, više očitanja i razdoblje bez podataka.',
  ),
  I13: dataRoom(
    'Prihvat nove serije mjerenja',
    'Na školsku postaju dolaze očitanja poznatih i nepoznatih uređaja. Prati put vrijednosti i mjerne jedinice od ulazne provjere do retka u bazi.',
  ),
  I14: dataRoom(
    'Primopredaja nadzora plastenika',
    'Jedan učenik šalje mjerenja, drugi ih pronalazi u svojem klijentu. Oznaka uređaja, vrijeme i ID služe im da potvrde kako gledaju isti uzorak.',
  ),
  U1: place(
    'analogni-ulaz',
    'Regulator svjetline na radnom stolu',
    'Okretanje potenciometra mijenja ulazni napon. Mikroupravljač očitava ADC kod i računa PWM izlaz kojim se u modelu podešava svjetlina diode.',
  ),
  U2: place(
    'tipkalo',
    'Brojač pritisaka u radionici',
    'Učenik jednom pritisne mehaničko tipkalo. Kontakt pritom može više puta promijeniti stanje. Program odlučuje koliko će se događaja dodati brojaču.',
  ),
  U3: place(
    'vrata',
    'Vrata školske radionice',
    'Učenik prinosi karticu čitaču na vratima. Program provjerava oznaku i vrijeme, a servo pomiče zasun na određeno vrijeme.',
  ),
  U4: policy,
  U5: policy,
  U6: policy,
  U7: lighting,
  U8: lighting,
  U9: lighting,
  PLC: place(
    'plc',
    'Upravljački panel pokraj transportne trake',
    'Na nastavnom panelu ulazi predstavljaju tipkala i osjetila stroja. Izlaz PLC-a upravlja priključenom lampicom koja na panelu pokazuje stanje procesa.',
  ),
};
export function scenePlace(id: string) {
  const key = id.replace(/^Š-/, '').split('.')[0];
  return topics[key.startsWith('PLC') ? 'PLC' : key];
}
export function changedPicture(p: Place) {
  return changedPictures[p.image];
}
export function illustrationAlt(p: Place) {
  return illustrations[p.image];
}

// Reference simulator for the real equipment and the task of each practical session.
const preparation: Record<string, string[]> = {
  Z1: ['raw', 'calibration', 'Z1.1'],
  Z2: ['Z2.1', 'Z2.1'],
  Z3: ['Z3.1', 'Z3.1', 'Z3.2'],
  Z4: ['Z4.1'],
  Z5: ['Z5.1', 'Z5.2'],
  Z6: ['Z6.1', 'Z6.4'],
  I2: ['I2.2'],
  I3: ['I3.3'],
  I4: ['I4.2'],
  I5: ['I5.2'],
  I6: ['I6.2'],
  I7: ['I7.4'],
  I8: ['I8.2'],
  I9: ['I9.2', 'I9.3'],
  I10: ['I10.2'],
  I11: ['I11.2'],
  I12: ['I12.2'],
  I13: ['I13.2'],
  I14: ['I14.2'],
  U1: ['U1.1', 'U1.2'],
  U2: ['U2.2'],
  U3: ['U3.1', 'U3.2'],
  U5: ['U5.1', 'U5.2'],
  U6: ['U6.2', 'U6.3'],
  U7: ['U7.1', 'U7.1'],
  U8: ['U8.1', 'U8.1', 'U8.2', 'U8.3'],
  U9: ['U9.1', 'U9.2', 'U9.3'],
  PLC: ['PLC01', 'PLC01', 'PLC04', 'PLC10', 'PLC10'],
};
export function rehearsalFor(id: string) {
  const [topic, part] = id.replace(/^Š-/, '').split('.');
  return preparation[topic]?.[Number(part) - 1];
}
