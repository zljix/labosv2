export const course = [
  {
    id: 'PLC01',
    title: 'Panel i ciklus',
    goal: 'Pritiskom na START uključi zelenu lampicu, a otpuštanjem je ugasi.',
    concept:
      'Ulaz I1 očitava napon na priključnici. Izlaz Q1 zatvara suhi kontakt. H1 svijetli kada je zatvoren cijeli strujni krug.',
    task: 'Spoji START na I1 i H1 preko Q1. Za oba položaja tipkala usporedi I1, Q1 i H1.',
  },
  {
    id: 'PLC02',
    title: 'Samodržanje START–STOP',
    goal: 'Nakon otpuštanja START-a H1 ostaje upaljena. Pritisak na STOP prekida rad.',
    concept:
      'STOP je fizički zatvoren u mirovanju (NC), zato otpušten daje I2 = 1. Obični programski kontakt I2 tada dopušta rad. Povratni kontakt Q1 čita prethodni ciklus.',
    task: 'Izvedi spoj E-06 sa sedam vodova. Usporedi povratnu granu u LAD-u i blok RS s prednošću resetiranja u FBD-u. Ispitaj šest stanja i predaj rješenje u zadanom jeziku.',
  },
  {
    id: 'PLC03',
    title: 'Logički uvjeti',
    goal: 'Usporedi serijsku i paralelnu vezu dvaju tipkala.',
    concept:
      'Serijski kontakti predstavljaju AND, a paralelni OR. Negirani kontakt propušta uvjet kada je vrijednost signala 0.',
    task: 'Spoji S1 na I1 i S2 na I2. Za H1 primijeni AND, za H2 OR, a za H3 negaciju I1. Predvidi sva četiri para ulaza.',
  },
  {
    id: 'PLC04',
    title: 'Vremenski članovi',
    goal: 'Usporedi odgodu uključenja i odgodu isključenja.',
    concept:
      'TON uključuje izlaz tek nakon neprekinutog uvjeta. TOF održava izlaz određeno vrijeme nakon prestanka uvjeta. Sat pokusa mjeri virtualno vrijeme.',
    task: 'Poveži S1 na I1. Za H1 zadaj TON od 3000 ms, a za H2 TOF od 2000 ms. Ispitaj pragove i kratki pritisak.',
  },
  {
    id: 'PLC05',
    title: 'Brojanje događaja',
    goal: 'Upali H1 nakon trećeg novog pritiska.',
    concept:
      'Uzlazni brid prijelaz je s 0 na 1. Brojilo CTU broji takve prijelaze. Trajno pritisnuto tipkalo daje jedan događaj.',
    task: 'Spoji S1 na I1, a S2 na I2. Podesi brojilo na 3 i resetiraj ga tipkalom S2.',
  },
  {
    id: 'PLC06',
    title: 'Krajnji prekidač',
    goal: 'Dopusti rad samo uz aktiviran krajnji prekidač.',
    concept: 'Pomični kontakt LS-C u mirovanju dodiruje LS-NC, a pri aktiviranju LS-NO.',
    task: 'Spoji LS-NO na I1, LS-NC na I2 i S1 na I3. H1 smije svijetliti samo dok su aktivni LS i S1. Pri otpuštanju LS mora se ugasiti.',
  },
  {
    id: 'PLC07',
    title: 'Induktivni senzor',
    goal: 'Razlikuj prisutnost metalne mete od broja dolazaka.',
    concept:
      'PNP senzor mora imati napajanje na B1+ i B1−. Njegov izlaz B1-S dovodi pozitivan signal dok je meta prisutna.',
    task: 'Spoji signal B1 na I1 i reset S1 na I2. H1 pokazuje prisutnost. H2 uključuje se nakon trećeg dolaska i gasi resetom.',
  },
  {
    id: 'PLC08',
    title: 'Relejni međusklop',
    goal: 'Upravljaj lampicom preko dodatnog releja R1.',
    concept:
      'Zavojnica i kontakt releja dva su strujna kruga. Pobuđeni relej spaja 11 i 14, a u mirovanju spojeni su 11 i 12.',
    task: 'Spoji START na I1. Preko Q1 napajaj zavojnicu R1, a H1 preko kontakta R1 11–14. Ispitaj učinak premještanja voda s 14 na 12.',
  },
  {
    id: 'PLC09',
    title: 'Tekstni zaslon TDE',
    goal: 'Prikaži stanje i broj predmeta te upravljaj pokusom s tekstnog zaslona.',
    concept:
      'Tipke F1–F4 ulazi su programa. Blok poruke prikazuje tekst kad je njegov EN aktivan. Oznaka {N} prikazuje stanje brojila.',
    task: 'START ili F1 pokreće rad, fizički STOP ga prekida, a F2 ga zaustavlja i poništava brojilo. Broji dolaske mete B1 te prikaži poruke o stanju i broju.',
  },
  {
    id: 'PLC10',
    title: 'Pakiranje serije',
    goal: 'Izvedi seriju od tri komada, prekid procesa i kontroliran ponovni start.',
    concept:
      'Dopuštenje za start, aktivan transport i potvrda prekida zasebna su stanja. Brojilo prati nove dolaske, a TDE prenosi naloge i stanje.',
    task: 'SW1 odabire automatski rad. Kutija mora biti prisutna 2 s prije novog START-a. Treći dolazak završava seriju. Gubitak kutije gasi transport i aktivira alarm. F1 utišava BZ, F2 priprema novu seriju. U ručnom načinu novi pritisak S1 daje jedan pomak.',
  },
] as const;
export type ExerciseId = (typeof course)[number]['id'];
export const exerciseById = (id: unknown) => course.find((e) => e.id === id);

interface Diagnostic {
  task: string;
  output: string;
  load: string;
  expected: ['0' | '1', '0' | '1'];
  terminal: string;
  options: string[];
  change: string;
}
const lampReturn: Diagnostic = {
  task: 'Pri S0 = 0 prekini povrat zelene lampice. Uključi S0 i pritisni START. Predvidi stanje izlaza i lampice te označi prekinutu priključnicu na lampici.',
  output: 'Q1',
  load: 'H1',
  expected: ['1', '0'],
  terminal: 'H1-',
  options: ['H1+', 'H1-', 'Q1.1', 'Q1.2'],
  change: 'Zamijeni obični kontakt I1 negiranim i usporedi što se događa pri otpuštanju tipkala.',
};
export const diagnostics: Record<ExerciseId, Diagnostic> = {
  PLC01: lampReturn,
  PLC02: {
    ...lampReturn,
    change:
      'U LAD-u privremeno ukloni povratni kontakt Q1. U FBD-u prekini vezu na R bloka RS. Usporedi reakciju na otpuštanje START-a i poruku uređivača.',
  },
  PLC03: {
    task: 'Prekini povrat žute lampice. Pritisni samo S2. Predvidi Q2 i H2 te označi prekinuti priključak na lampici.',
    output: 'Q2',
    load: 'H2',
    expected: ['1', '0'],
    terminal: 'H2-',
    options: ['H1-', 'H2+', 'H2-', 'Q2.2'],
    change: 'Zamijeni OR serijskom vezom i nađi ulazni par koji razlikuje dva programa.',
  },
  PLC04: {
    task: 'Prekini povrat H2. Pritisni i otpusti S1. Jednu sekundu nakon otpuštanja usporedi Q2 i H2. Gdje je prekinut povrat?',
    output: 'Q2',
    load: 'H2',
    expected: ['1', '0'],
    terminal: 'H2-',
    options: ['I1', 'H2+', 'H2-', 'Q2.1'],
    change: 'Promijeni prag TON-a s 3000 na 1500 ms. Na tragu pronađi prvi ciklus u kojem se uključi Q1.',
  },
  PLC05: {
    task: 'Odspoji vod za reset na ulazu PLC-a. Nakon tri odvojena pritiska S1 pritisni S2. Predvidi Q1 i H1 te označi odspojeni ulaz.',
    output: 'Q1',
    load: 'H1',
    expected: ['1', '1'],
    terminal: 'I2',
    options: ['I1', 'I2', 'S2-B', 'H1-'],
    change: 'Povećaj prag s tri na četiri i provjeri utjecaj dugog trećeg pritiska.',
  },
  PLC06: {
    task: 'Odspoji vod radnog kontakta LS-NO na strani PLC-a. Aktiviraj LS i pritisni S1. Predvidi Q1 i H1 te označi odspojeni ulaz.',
    output: 'Q1',
    load: 'H1',
    expected: ['0', '0'],
    terminal: 'I1',
    options: ['I1', 'I2', 'I3', 'LS-C'],
    change: 'Zamijeni adresu dozvole s I1 na I2. Ispitaj u kojem položaju LS sada dopušta rad.',
  },
  PLC07: {
    task: 'Prekini negativni priključak napajanja senzora. Približi metalnu metu. Predvidi Q1 i H1 te označi odspojeni priključak senzora.',
    output: 'Q1',
    load: 'H1',
    expected: ['0', '0'],
    terminal: 'B1-',
    options: ['B1+', 'B1-', 'B1-S', 'I1'],
    change: 'Zadrži metu pred senzorom pet ciklusa i usporedi stanje brojila s pet pojedinačnih dolazaka.',
  },
  PLC08: {
    task: 'Prekini povrat zavojnice R1 i pritisni START. Predvidi Q1 i H1 te označi odspojenu priključnicu zavojnice.',
    output: 'Q1',
    load: 'H1',
    expected: ['1', '0'],
    terminal: 'R1-A2',
    options: ['R1-A1', 'R1-A2', 'R1-11', 'R1-14'],
    change: 'Premjesti vod s R1-14 na R1-12. Provjeri H1 prije i poslije pritiska.',
  },
  PLC09: {
    task: 'Odspoji signal fizičkog STOP-a na strani PLC-a. Na TDE-u aktiviraj F1. Predvidi Q1 i H1 te označi odspojeni ulaz.',
    output: 'Q1',
    load: 'H1',
    expected: ['0', '0'],
    terminal: 'I2',
    options: ['I1', 'I2', 'I3', 'STOP-A'],
    change: 'Uredi poruku o radu tako da sadrži broj komada. U izdvojenom TDE-u prati učinak nove mete.',
  },
  PLC10: {
    task: 'Prekini povrat zujalice pa pokreni automatsku seriju. Nakon prvog predmeta ukloni kutiju. Prije potvrde alarma predvidi Q4 i stanje zujalice te označi prekinuti priključak na zujalici.',
    output: 'Q4',
    load: 'BZ',
    expected: ['1', '0'],
    terminal: 'BZ-',
    options: ['Q4.1', 'Q4.2', 'BZ+', 'BZ-'],
    change:
      'Promijeni veličinu serije s tri na četiri. Spremi zasebne tragove uredne serije i prekida te usporedi broj, transport i alarm.',
  },
};
