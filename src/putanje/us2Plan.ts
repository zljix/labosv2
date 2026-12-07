/** The supplementary US 2 terms from „Labos – raspored i ishodi”. Availability comes from the live annual path. */
export type PlannedTerm = {
  slot: number;
  id: string;
  title: string;
  outcomes: string;
};

export const plannedTerms: PlannedTerm[] = [
  { slot: 3, id: "U1.3", title: "Zašto dva pretvornika drukčije očitaju isti napon?", outcomes: "M1, M4" },
  { slot: 4, id: "U1.4", title: "Može li pogon postupno dosegnuti puni izlaz?", outcomes: "M1, M4" },
  { slot: 7, id: "U2.3", title: "Hoće li dugi pritisak proizvesti i kratku naredbu?", outcomes: "M2, M3" },
  { slot: 10, id: "U3.3", title: "Znači li pomak serva da su vrata otvorena?", outcomes: "M2, M4" },
  { slot: 11, id: "U3.4", title: "Produžuje li kartica na čitaču dozvolu unedogled?", outcomes: "M2, M3" },
  { slot: 18, id: "PLC11", title: "Dva prekida, ista ugašena lampica", outcomes: "L1, L4" },
  { slot: 19, id: "PLC12", title: "Koji impuls PLC uopće vidi?", outcomes: "L1, L3" },
  { slot: 20, id: "PLC13", title: "Broj samo predmete koji ostaju u mjernoj zoni", outcomes: "L2, L3" },
  { slot: 21, id: "PLC14", title: "Preusmjerivač između ručnog i automatskog rada", outcomes: "L2, L3, L4" },
  { slot: 22, id: "PLC15", title: "Daju li LAD i FBD jednak odziv pri primopredaji?", outcomes: "L1, L2, L3, L4" },
  { slot: 25, id: "Z1.3", title: "Zaslon prikazuje sliku, ali dodir ne stiže", outcomes: "K1, K2" },
  { slot: 26, id: "Z1.4", title: "Vrijedi li kalibracija i u suprotnom kutu?", outcomes: "K1, K2" },
  { slot: 27, id: "Z1.5", title: "Jedna gesta, jedna naredba", outcomes: "K2" },
  { slot: 31, id: "Z2.4", title: "Čiji sat pomiče vrh na grafu?", outcomes: "K2, K3" },
  { slot: 32, id: "Z2.5", title: "Koliko je dugo bilo prevruće?", outcomes: "K2, K3" },
  { slot: 35, id: "Z3.3", title: "Koliko pogrešnih uključenja prihvaćamo?", outcomes: "K2, K4" },
  { slot: 36, id: "Z3.4", title: "Smije li sučelje reći da svjetlo gori?", outcomes: "K2, K4" },
  { slot: 37, id: "Z3.5", title: "Koji krug rasvjete treba uključiti?", outcomes: "K2, K4" },
  { slot: 40, id: "Z4.3", title: "Koja veza isporuči cijelu rutu s 40 mJ?", outcomes: "C1, C2, C3" },
  { slot: 45, id: "Z5.5", title: "Jedan uzorak poslan dvaput", outcomes: "C2, C3" },
  { slot: 46, id: "Z5.6", title: "Kada drugi preglednik mora osvježiti prikaz?", outcomes: "C2, C3" },
  { slot: 51, id: "Z6.5", title: "Kojoj skupini referentnih očitanja vjerovati?", outcomes: "K3, C3" },
  { slot: 52, id: "Z6.6", title: "Smije li zakašnjeli paket poništiti svježi prikaz?", outcomes: "C2, C3" },
  { slot: 56, id: "U5.3", title: "Privremeno dopuštenje za rad u zadanoj smjeni", outcomes: "S1, S3, S4" },
  { slot: 57, id: "U5.4", title: "Kojemu se poslužitelju smije vjerovati?", outcomes: "S2, S4" },
  { slot: 61, id: "U6.4", title: "Je li politika postala prestroga?", outcomes: "S1, S4, S5" },
  { slot: 62, id: "U6.5", title: "Može li se odluka dokazati iz dnevnika?", outcomes: "S3, S5" },
  { slot: 64, id: "U7.2", title: "Gdje smjestiti senzor za radnu plohu?", outcomes: "A1, A4" },
  { slot: 65, id: "U7.3", title: "Možemo li dokazati traženo vrijeme odziva?", outcomes: "A1, A4" },
  { slot: 69, id: "U8.4", title: "Kad svjetiljka obasja vlastiti senzor", outcomes: "A1, A2" },
  { slot: 70, id: "U8.5", title: "Ostaje li osoba prisutna nakon drugog pokreta?", outcomes: "A2" },
  { slot: 71, id: "U8.6", title: "Zašto rasvjeta bljesne pri dvjema istodobnim promjenama?", outcomes: "A1, A2" },
  { slot: 72, id: "U8.7", title: "Tko upravlja kada istekne ručno preuzimanje?", outcomes: "A1, A2" },
  { slot: 76, id: "U9.4", title: "Koliko energije košta odgođeno gašenje?", outcomes: "A2, A3" },
  { slot: 77, id: "U9.5", title: "Vrijedi li odabrana postavka i za drugo jutro?", outcomes: "A3" },
  { slot: 78, id: "U9.6", title: "Primopredaja rasvjete iz radionice u prodavaonicu", outcomes: "A1, A2, A3, A4" },
];

export type Workshop = {
  theme: string;
  endSlot: number;
  title: string;
  anchor: string;
  related: string[];
  action: string;
  evidence: string;
};

export const workshops: Workshop[] = [
  {
    theme: 'Mikroupravljači', endSlot: 11,
    title: 'Vrijeme dozvole za ulaz', anchor: 'U3.2',
    related: ['U3.1', 'U3.3', 'U3.4'],
    action: 'Prati brojač i naredbu servu. Nakon uklanjanja kartice ispitaj novi dolazak neposredno prije isteka dozvole i u trenutku isteka.',
    evidence: 'Označi istek za oba zadana roka. Na shemi razlikuj naredbu servu i kontakt koji potvrđuje položaj vrata.',
  },
  {
    theme: 'Programirljivi logički upravljači', endSlot: 22,
    title: 'Pakiranje triju predmeta', anchor: 'PLC10',
    related: ['PLC01', 'PLC02', 'PLC05', 'PLC13'],
    action: 'Na simuliranoj liniji usporedi STOP, nastavak rada i RESET. Promatraj zadržani ulaz pri novom START-u.',
    evidence: 'Uz shemu i svoj LAD ili FBD priloži retke brojila i izlaza. Odvoji naredbu traci od odziva pogona.',
  },
  {
    theme: 'Korisnička sučelja', endSlot: 37,
    title: 'Dodir, mjerenje i govorna naredba', anchor: 'Z3.5',
    related: ['Z1.1', 'Z1.3', 'Z2.2', 'Z3.1', 'Z3.2'],
    action: 'Provjeri dodir i očitanje senzora, a zatim zadaj govornu naredbu s nazivom zone i bez njega. Ispitaj pojašnjenje i odustajanje.',
    evidence: 'Sačuvaj dva dodira, redak s nulom i redak bez mjerenja. Uz rječnik naredbi označi odgovor te oba izlaza rasvjete.',
  },
  {
    theme: 'Komunikacijski protokoli', endSlot: 52,
    title: 'P1 mjeri dok je veza prekinuta', anchor: 'Z6.4',
    related: ['Z6.1', 'Z6.2', 'Z6.3', 'Z5.1', 'Z5.2'],
    action: 'Prije prekida, tijekom prekida i nakon povratka veze usporedi lokalni alarm s posljednjim udaljenim uzorkom.',
    evidence: 'Za sva tri trenutka navedi oznaku uzorka, vlagu, vrijeme mjerenja i starost. Poveži prvi vraćeni zapis s odgovorom na njegov GET zahtjev.',
  },
  {
    theme: 'Sigurnost ugradbenih sustava', endSlot: 62,
    title: 'Mjerenje učinka zaštitnih mjera', anchor: 'U6.2',
    related: ['U4.1', 'U5.2', 'U6.1', 'U6.3'],
    action: 'Primijeni početnu i izmijenjenu politiku na iste zahtjeve T1–T6. Za odbijeni zahtjev pronađi provjeru na kojoj se zaustavio.',
    evidence: 'Usporedi dva dnevnika. Zabilježi promjene izlaza, otkrivanje stanja i radnje koje ovlašteni korisnik i dalje može izvesti.',
  },
  {
    theme: 'Primjena ugradbenih sustava', endSlot: 78,
    title: 'Rasvjeta s jednim i dvama pragovima', anchor: 'U9.3',
    related: ['U8.2', 'U8.3', 'U9.2', 'U9.6'],
    action: 'Promijeni samo donji prag s 250 na 295 lx. Ponovi isti ulazni niz pa ispitaj novi ulazak i ručni prioritet.',
    evidence: 'Priloži tragove M, R-A, R-B i N. Označi prvi razlaz, broj preklapanja i vrijeme od ulaska do prvog svjetla.',
  },
];
