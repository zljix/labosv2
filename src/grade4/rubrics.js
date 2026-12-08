import embedded from './iot/embeddedCards.json' with {type:'json'};
import workshopCards from './iot/lessons.json' with {type:'json'};
import {stationCriteria} from '../dvosati/stationRules.js';
// The descriptions below are frozen into each published school assignment.
const checks = {
  Z1: [
    'Dodir unutar zone preklapa relej pri svakom pritisku.',
    'Dodir izvan zone ne mijenja zapamćeni izlaz.',
    'Proširenje desnog ruba uključuje točku (265, 100), a točku (285, 100) ostavlja izvan zone.',
  ],
  Z2: [
    'Maksimum pripada valjanom uzorku u novom nizu.',
    'Vrijeme maksimuma odgovara vremenu tog uzorka.',
    'Uz gornju granicu 60 °C označava nevaljana očitanja i točno ih broji.',
  ],
  Z3: [
    'Naredbe uključi i isključi djeluju i uz veliko slovo ili završnu točku.',
    'Nepoznata naredba čuva izlaz i vraća povratnu poruku.',
    'Dodani sinonim „upali svjetlo” uključuje rasvjetu.',
  ],
  Z4: [
    'Wi-Fi i NB-IoT isporučuju poruku unutar nastavnog dosega.',
    'BLE zahtijeva pristupnik, a prekid mreže zaustavlja isporuku.',
    'Usporedba energije i ponašanje izvan dosega odgovaraju profilima.',
  ],
  Z5: [
    'Valjani uzorak ima status 201 i istu oznaku, temperaturu i vlagu na sva tri mjesta.',
    'Nevaljan uzorak vraća 400 i čuva prethodno primljeno mjerenje.',
    'Prekid i oporavak veze ažuriraju klijenta tek pri povratku veze.',
  ],
  Z6: [
    'Dvije zadane reference daju 100 % i 0 % vlage.',
    'Međuočitanje se skalira, a vrijednost izvan radnog raspona ograničava.',
    'Lokalni alarm radi tijekom prekida i bilježi se novi trenutak isporuke nakon oporavka.',
  ],
  U1: [
    'Krajevi ADC raspona daju izlaze 0 i 255.',
    'Izlaz i napon za srednje očitanje odgovaraju 12-bitnom pretvorniku.',
    'Ulazi izvan raspona ograničavaju PWM i napon na oba kraja.',
  ],
  U2: [
    'Svaki stvarni pritisak povećava brojač jednom.',
    'Titranje i zadržana tipka ne dodaju pritisak.',
    'Prvi pritisak nema prethodni razmak, a drugi daje izmjereno vrijeme u ms.',
  ],
  U3: [
    'Važeća oznaka otvara bravu i pomiče servo.',
    'Nepoznata i istekla oznaka odbijaju se dok je brava zatvorena.',
    'Servo se vraća u zaključani položaj nakon zadanog trajanja.',
  ],
  U4: [
    'Anoniman zahtjev zaštićenoj postaji biva odbijen.',
    'Naredba čitatelja čuva stanje releja.',
    'Upravitelj prolazi samo uz potvrđeno povjerenje u vezu.',
  ],
  U5: [
    'Čitatelj može očitati stanje, ali ga ne može mijenjati.',
    'Upravitelj daje obje naredbe za izlaz.',
    'Gubitak povjerenja odbija dopuštenu ulogu i čuva izlaz.',
  ],
  U6: [
    'Ovlašteni upravitelj zadržava upravljanje izlazom.',
    'Anonimna i čitateljska naredba ne mijenjaju izlaz.',
    'Program odbija promjenu i čuva ranije stanje kada veza izgubi povjerenje.',
  ],
  U7: [
    'U automatskom načinu prag razlikuje tamnu i osvijetljenu prostoriju.',
    'Odlazak korisnika gasi svjetlo.',
    'Obje ručne naredbe imaju prednost pred automatikom.',
  ],
  U8: [
    'Promjena zadanog praga utječe na automatski izlaz pri istoj osvijetljenosti.',
    'Ulaz prisutnosti mijenja izlaz neovisno o osvijetljenosti.',
    'Ručno uključenje i povratak u automatski način daju očekivane izlaze.',
  ],
  U9: [
    'Slabi i jaki podražaj daju potrebne izlaze.',
    'Histereza zadržava stanje oko praga i smanjuje broj preklapanja.',
    'Odziv na odlazak i ručnu naredbu očuvan je i nakon optimizacije.',
  ],
  I1: [
    'Dvije mapirane tablice postoje i mjerenje ima strani ključ.',
    'Pokus ORM-a pohranjuje treći uređaj.',
    'Spremljena su mjerenja koja pripadaju barem dvama uređajima.',
  ],
  I2: [
    'Obje tablice imaju primarni ključ.',
    'Mjerenje ima obvezan strani ključ i baza odbija nepostojeći uređaj.',
    'Svojstvo vrijednost mapirano je na drukčije imenovan stupac koji čuva izmjereni broj.',
  ],
  I3: [
    'Pokus ORM-a sprema najmanje tri mjerenja.',
    'Mjerenja pripadaju dvama uređajima s postojećim identifikatorima.',
    'ORM vraća objekt {uredaj, od, do, raspon, prazan}. Raspon sadrži tražene zapise s id, a prazan je niz za vrijeme bez mjerenja.',
  ],
  I4: [
    'Promjena modela proizvodi plan migracije prije primjene.',
    'Primijenjena migracija dodaje stupac lokacija uređaju.',
    'Ranije mjerenje i njegovi ključevi ostaju sačuvani.',
  ],
  I5: [
    'Pokus nad dvama poznatim zapisima zadržava njihove identifikatore.',
    'Mijenja se brojčana vrijednost točno jednog postojećeg mjerenja.',
    'Drugo mjerenje i pripadnost objema postajama ostaju očuvani nakon ponovnog otvaranja.',
  ],
  I6: [
    'POST s brojem vraća 201 te sprema isto mjerenje.',
    'Broj u navodnicima i nepotpun JSON vraćaju 400 bez upisa.',
    'GET prema vraćenom ID-u vraća istu vrijednost i vrijeme.',
  ],
  I7: [
    'POST i GET dijele isti trajni identifikator.',
    'PUT mijenja postojeći zapis bez dodavanja novoga.',
    'DELETE vraća 204, a novi GET vraća 404 i potvrđuje brisanje.',
  ],
  I8: [
    'Valjane temperature na granicama −40 i 85 °C su prihvaćene.',
    'Pogrešan tip i prekoračeni raspon vraćaju 400 bez dodatnog retka.',
    'Nepotpun JSON vraća 400, a nedostupan zapis vraća 404.',
  ],
  I9: [
    'Temperaturna ruta i dalje sprema °C.',
    'POST /vlaga sprema ispravan postotak i odbija vrijednost iznad 100 bez upisa.',
    'GET /vlaga vraća samo spremljena mjerenja vlage.',
  ],
  I10: [
    'POST vraća ID koji postoji u bazi.',
    'Ponovljeni GET prema ID-u nakon otvaranja baze vraća cijeli zapis.',
    'Dva uređaja zadržavaju odvojena mjerenja i identifikatore.',
  ],
  I11: [
    'Ulazni DTO sprema dopuštena polja u pravi redak.',
    'Poslani id i interna bilješka ne mogu zamijeniti vrijednosti poslužitelja.',
    'Izlaz sadrži identitet uređaja, vrijednost, jedinicu i vrijeme te skriva internu bilješku.',
  ],
  I12: [
    'Zapis pročitan prema ID-u sadržava odgovarajuću vrijednost.',
    'Zajednički filtar vremena i uređaja vraća samo traženi zapis.',
    'Prazan raspon vraća 200 i prazan JSON niz.',
  ],
  I13: [
    'Prihvaćaju se obje granice radnog raspona.',
    'Nevaljan tip, raspon, jedinica i nepoznat uređaj odbijaju se bez upisa.',
    'Dohvat prema ID-u vraća prihvaćen zapis, a poslužitelj određuje identifikator.',
  ],
  I14: [
    'Dva uređaja dobivaju dva trajna zapisa s pripadnim identifikatorima.',
    'Nevaljano mjerenje i neispravan JSON čuvaju oba ranija retka.',
    'Nakon otvaranja baze vremenski filtar i uređaj vraćaju upravo traženi uzorak.',
  ],
};
// The index for each consecutive dvosat selects one of its parent topic’s three checks.
const focusByPart = {
  Z1: [0, 2], Z2: [0, 2, 2], Z3: [0, 2], Z4: [0, 1], Z6: [0, 1, 2, 2],
  U1: [1, 2], U2: [0, 1], U3: [0, 2], U4: [0], U5: [0, 2], U6: [0, 1, 0], U7: [0], U8: [1, 0, 2],
  I1: [1, 2], I2: [0, 1, 2], I3: [0, 1, 2, 2], I4: [0, 2], I5: [0, 1, 2], I6: [0, 1],
  I7: [0, 1, 2, 2], I8: [1, 0, 2, 1], I9: [1, 2, 0], I10: [0, 1], I11: [1, 2, 0], I12: [0, 1, 2], I13: [2, 0, 1], I14: [0, 2],
};
export function annualFocus(unit) {
  const [topic, part] = unit.split('.');
  return focusByPart[topic]?.[Number(part)-1];
}
const traceOutcomes = {
  "Z3.5": [
    "Nakon potpune naredbe mijenja se samo odabrani krug.",
    "Dvosmislena naredba čeka pojašnjenje, a odustajanje ne pomiče izlaze."
  ],
  "Z6.6": [
    "Na tragu razlikuje vrijeme mjerenja od vremena dostave i očitava prikazani uzorak.",
    "Provjerava broj sačuvanih zapisa i osvježavanje pokazivača nakon dolaska novijeg uzorka."
  ],
  "PLC12": [
    "Prepoznaje da impuls od 30 do 70 ms nije očitan ni u jednom od triju ciklusa.",
    "Predviđa očitanje pomaknutog i rubnog impulsa te provjerava zadržavanje do resetiranja."
  ],
  "U5.4": [
    "Određuje na kojem je koraku odbijen identitet usluge.",
    "Razlikuje istek valjanosti, odbijenu naredbu i dopušteno očitanje zaključane brave."
  ],
  "U8.6": [
    "U pojedinačnoj obradi prepoznaje koji poredak istodobnih događaja privremeno uključuje relej.",
    "Provjerava oba poretka u skupnoj obradi i prepoznaje međustanje na vremenski razmaknutim događajima."
  ]
};
/** @returns {{id:string,description:string,maxPoints:number}[]} */
export function criteriaFor(unit, version = '') {
  if(Object.hasOwn(embedded,unit)){
    const c=embedded[unit];
    return ['Predviđanje i ponovljiv početni pokus.',c.check1,c.check2,'Promijenjeno pravilo u B i neovisnoj provjeri.','Oba očitanja i prvi različiti redak traga.'].map((description,i)=>({id:'k'+(i+1),description,maxPoints:2}));
  }
  if(Object.hasOwn(workshopCards,unit)){
    const card=workshopCards[unit];
    return [
      ['predvidi',1,'Predviđena vrijednost prvog opažanja odgovara početnim uvjetima.'],
      ['pokus-a',1,'Početni se pokus može ponovno izvesti.'],
      ['ishod-1',2,card.check1],['ishod-2',2,card.check2],
      ['promjena',1,'Spremljen je promijenjeni program ili pravilo.'],
      ['pokus-b',1,'B i neovisni slučaj ponavljaju se s predanom izmjenom.'],
      ['par',1,'Usporedba navodi oba stvarna očitanja.'],
      ['dokaz',1,'Odabran je odgovarajući redak traga.'],
    ].map(([id,maxPoints,description])=>({id:String(id),maxPoints:Number(maxPoints),description:String(description)}));
  }
  if(Object.hasOwn(traceOutcomes,unit)) {
    const descriptions=['Pokus A može se ponoviti iz zadanog početnog stanja.',...traceOutcomes[unit],
      'Pokus B ponavlja traženi niz uz jednu kontroliranu promjenu.','Usporedba izdvaja prvi razlaz i potvrđuje ga tragom.'];
    return descriptions.map((description,i)=>({id:['pokus-a','ishod-1','ishod-2','pokus-b','usporedba'][i],description,maxPoints:2}));
  }
  if (unit === 'Z1.4') return [
    {id:'predvidi', maxPoints:1, description:'Upisana su predviđanja položaja piksela za oba kontrolna dodira u pokusu A.'},
    {id:'pokus-a', maxPoints:1, description:'Početno preslikavanje ponavlja svih pet zadanih dodira.'},
    {id:'kontrola', maxPoints:2, description:'Odstupanje na obje kontrolne točke i dodatnom kontrolnom dodiru iznosi najviše 2 px po osi.'},
    {id:'orijentacija', maxPoints:2, description:'Tri referentne točke zadržavaju ispravnu međusobnu orijentaciju po objema osima.'},
    {id:'promjena', maxPoints:1, description:'Između A i B promijenjen je samo smjer obrnute osi.'},
    {id:'pokus-b', maxPoints:1, description:'Pokus B ponavlja istih pet dodira iz predane završne postavke.'},
    {id:'pogreske', maxPoints:1, description:'Točno su očitane najveće apsolutne pogreške po osi na kontrolnim točkama u A i B.'},
    {id:'dokaz', maxPoints:1, description:'Odabrana je kontrolna točka koja dokazuje najveću pogrešku u pokusu A.'},
  ];
  if(unit==='Z1.3')return [
    ['predvidi',1,'Predviđanje primitka prvog dodira uz početni pokus.'],
    ['pokus-a',1,'Izvršiva početna shema i zadana tri dodira.'],
    ['dodiri',2,'Tri odgovarajuća para koordinata i kontrolni dodir.'],
    ['simbol',2,'Simbol na zaslonu ostaje ispravan u oba pokusa.'],
    ['vod',1,'Promijenjen je samo vod TOUCH.CS.'],
    ['pokus-b',1,'Pokus B ponavlja se sa završnom shemom.'],
    ['par',1,'Točno očitan prvi primljeni par u B uz izostanak para u A.'],
    ['vrijeme',1,'Točno označen prvi različiti redak vremenske osi.'],
  ].map(([id,maxPoints,description])=>({id:String(id),maxPoints:Number(maxPoints),description:String(description)}));
  if (unit === 'Z2.2' && version !== '29C.1') return [
    {id:'pokus',maxPoints:2,description:'Zabilježen je ponovljiv niz s izostalim očitanjem, nulom, očitanjem izvan raspona i valjanim ekstremom.'},
    {id:'ishod',maxPoints:4,description:'Program razlikuje izostanak, valjanu nulu, očitanje izvan raspona i prihvatljiv ekstrem te za svaki slučaj vraća razlog.'},
    {id:'ponavljanje',maxPoints:2,description:'U pokusu B ponovljen je isti niz u istim trenucima uz zamjenu izostalog očitanja nulom.'},
    {id:'usporedba',maxPoints:2,description:'Ponovljeni izlazi potvrđuju da se prekid u A pretvara u valjanu točku na 0 °C u B, a ostale odluke ostaju jednake.'},
  ];
  if(Object.hasOwn(stationCriteria,unit))return stationCriteria[unit].map((description,i)=>({id:['postupak','usporedba','provjera','odgovor'][i],description,maxPoints:[2,3,3,2][i]}));
  if (unit === 'Z5.3') return [
    {id:'pocetak',maxPoints:2,description:'Za početnih 65 % predviđaš status i broj spremljenih uzoraka.'},
    {id:'granice',maxPoints:3,description:'Za 0 % i 100 % predviđaš prihvat i novi broj zapisa.'},
    {id:'odbijanje',maxPoints:3,description:'Za 101 % i negativnu vlagu predviđaš odbijanje i očuvan broj zapisa.'},
    {id:'dohvat',maxPoints:2,description:'Nakon odbijanja ponovno čitaš raniji uzorak, predviđaš ishod i ispravno tumačiš očuvanje podataka.'},
  ];
  if(unit==='I6.1')return [
    {id:'dohvat',maxPoints:3,description:'Pokus A dohvaća postojeće mjerenje prema ID-u i vraća podatke iz početne baze.'},
    {id:'upis',maxPoints:3,description:'Pokus B šalje novi broj. API odgovara statusom 201 i sprema upravo jedan novi redak.'},
    {id:'ocuvanje',maxPoints:2,description:'Nakon POST-a svi raniji retci ostaju sačuvani i raniji se ID ponovno može dohvatiti.'},
    {id:'provjera',maxPoints:2,description:'Ponovni GET novog ID-a vraća spremljenu vrijednost, uređaj, jedinicu i vrijeme.'},
  ];
  const focus=annualFocus(unit);
  if(focus!==undefined)return [
    {id:'pokus',maxPoints:2,description:'Spremljen je barem jedan pokus koji poslužitelj može izvesti.'},
    {id:'ishod',maxPoints:4,description:checks[unit.split('.')[0]][focus]},
    {id:'ponavljanje',maxPoints:2,description:'Oba se pokusa izvode, ulazi ili program se razlikuju, a B odgovara predanom izvoru.'},
    {id:'usporedba',maxPoints:2,description:'Usporedba ponovljenih pokusa potvrđuje razliku u ishodu.'},
  ];
  const pair =
    unit === 'U9'
      ? 'Pokus B smanjuje stvarni broj preklapanja u odnosu na A uz iste podražaje i očuvane krajnje izlaze.'
      : unit === 'U6'
        ? 'Isti zahtjevi u pokusima A i B pokazuju uklonjeno neovlašteno upravljanje uz očuvanu dopuštenu naredbu.'
        : 'Poslužitelj ponavlja dva spremljena pokusa A i B te opaža različit rezultat. Pokus B pripada predanoj inačici programa.';
  return [...checks[unit], pair].map((description, i) => ({
    id: ['osnova', 'primjena', 'granica', 'pokusi'][i],
    description,
    maxPoints: [3, 3, 2, 2][i],
  }));
}
export function schoolProfile(path, unit, title, version = '') {
  if(Object.hasOwn(embedded,unit)||Object.hasOwn(workshopCards,unit)) return {
    id:'IoT2-'+path+'-'+unit+'@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'IoT2.1',
    title:unit+' · '+title,targets:['postaja4'],instructions:'Predvidi, izvedi A i B, provjeri novi ulaz i označi dokaz.',
    criteria:criteriaFor(unit),contract:{version:1,station:'postaja4',path,unit,suite:'IoT2.1',
      scenario:{cleanStart:true,independentCase:true},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};
  if(Object.hasOwn(traceOutcomes,unit)) return {
    id:'US2-R1-'+path+'-'+unit+'@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'US2-R1.1',
    title:unit+' · '+title,targets:['postaja4'],
    instructions:'Spremi pokuse A i B, provjeri neovisan slučaj i obrazloži razliku iz svojih tragova.',
    criteria:criteriaFor(unit),contract:{version:1,station:'postaja4',path,unit,suite:'US2-R1.1',
      scenario:{cleanStart:true,independentCase:true},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};

  if (unit === 'Z1.4') return {
    id:'N2-'+path+'-Z1.4@1', taskKey:path+'/'+unit, kind:'grade4-station', checkerVersion:'29C.1',
    title:unit+' · '+title, targets:['postaja4'],
    instructions:'Zabilježi početno i ispravljeno preslikavanje istih pet dodira. Predaj oba traga, najveće pogreške po osi i kontrolnu točku koja potvrđuje početnu pogrešku.',
    criteria:criteriaFor(unit),
    contract:{version:1, station:'postaja4', path, unit, suite:'N2-Z1.4',
      scenario:{reversedAxis:path==='iot2'?'x':'y', referencePoints:3, controlPoints:2, tolerancePx:2},
      limits:{projectBytes:2097152, outputBytes:65536, runMs:35000}},
  };
  if (unit === 'Z2.2' && version !== '29C.1') return {
    id:'30A-'+path+'-'+unit+'@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'30A.1',
    title:unit+' · '+title,targets:['postaja4'],instructions:'Predvidi odluke, zabilježi pokus A s prekidom i pokus B s nulom u istom trenutku. Usporedi tablicu i graf.',
    criteria:criteriaFor(unit),contract:{version:1,station:'postaja4',path,unit,suite:'30A.1',
      scenario:{minTemperature:-40,maxTemperature:85,missing:null},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};
  if(unit==='Z1.3')return {id:'N2-'+path+'-Z1.3@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'29C.1',
    title:unit+' · '+title,targets:['postaja4'],instructions:'Predaj sheme i vremenske tragove za početni i popravljeni spoj.',
    criteria:criteriaFor(unit),contract:{version:1,station:'postaja4',path,unit,suite:'N2-Z1.3',scenario:{touchCS:6,displayCS:5},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};
  if(annualFocus(unit)!==undefined)return {
    id:'29C-'+path+'-'+unit+'@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'29C.1',
    title:unit+' · '+title,targets:['postaja4'],instructions:'Izvedi zadatak dvosata i zabilježi pokuse A i B. Nastavnik zasebno pregledava zapisnik.',
    criteria:criteriaFor(unit,version),contract:{version:1,station:'postaja4',path,unit,suite:'29C.1',
      scenario:{topic:unit.split('.')[0],focus:annualFocus(unit)},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};
  if(Object.hasOwn(stationCriteria,unit))return {
    id:'28E-'+path+'-'+unit+'@1',taskKey:path+'/'+unit,kind:'grade4-station',checkerVersion:'28E.1',title:unit+' · '+title,
    targets:['postaja4'],instructions:'Izvedi pokuse i odgovori na samostalnu provjeru. Poslužitelj ponavlja zapise iz tvoje predaje.',
    criteria:criteriaFor(unit),contract:{version:1,station:'postaja4',path,unit,suite:'28E.1',scenario:{maxOperations:80},limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}}};
  if (unit === 'Z5.3') return {
    id:'28D-'+path+'-'+unit+'@1', taskKey:path+'/'+unit, kind:'grade4-station', checkerVersion:'28D.1',
    title:unit+' · '+title, targets:['postaja4'],
    instructions:'Za svaki zahtjev predvidi status i broj zapisa. Poslužitelj ponavlja zahtjeve i uspoređuje predviđanja s ishodima. U zaključku navedi dva retka dnevnika za nastavnički pregled.',
    criteria:criteriaFor(unit),
    contract:{version:1,station:'postaja4',path,unit,suite:'28D.1',scenario:{maxRequests:100},
      limits:{projectBytes:2097152,outputBytes:65536,runMs:35000}},
  };
  return {
    id: '28B-' + path + '-' + unit + '@1',
    taskKey: path + '/' + unit,
    kind: 'grade4-station',
    checkerVersion: '28B.1',
    title: unit + ' · ' + title,
    targets: ['postaja4'],
    instructions:
      'Školski provjeravač izvodi spremljeni program na novim ulazima. Jedan ponovljiv pokus otvara prva 3 boda. Za sljedećih 5 zabilježi različite pokuse A i B, pri čemu B odgovara predanom izvoru. Preostala 2 boda potvrđuju izmjerenu razliku. Nastavnik zasebno pregledava zaključak i rad na opremi.',
    criteria: criteriaFor(unit),
    contract: {
      version: 1,
      station: 'postaja4',
      path,
      unit,
      suite: '28B.1',
      scenario: { replaySlots: 2, seededVariants: 19 },
      limits: { projectBytes: 2097152, outputBytes: 65536, runMs: 35000 },
    },
  };
}
