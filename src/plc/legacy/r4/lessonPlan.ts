import type { ExerciseId } from './course';

interface Activity {
  title: string;
  minutes: number;
  activity: string;
  evidence: string;
}

const activities: Record<ExerciseId, Activity[]> = {
  PLC01: [
    {
      title: 'Od tipkala do lampice', minutes: 15,
      activity: 'Na nacrtu pronađi START, ulaz I1, izlaz Q1 i zelenu lampicu H1. U jednom ciklusu PLC očita ulaze, izvrši program i postavi izlaze. Prstom prati put signala od tipkala do lampice.',
      evidence: 'Nacrtaj četiri koraka strelicama. Predvidi što ćeš vidjeti dok držiš START i kad ga otpustiš.',
    },
    {
      title: 'Spoji ulazni i izlazni krug', minutes: 30,
      activity: 'Postavi S0 na 0. U tablici oglednog spoja pronađi pet vodova. Na panelu dodaj svaki vod odabirom njegovih dviju priključnica. Prvo spoji START s napajanjem i I1, zatim provedi napajanje kroz kontakt Q1 i lampicu do povrata M.',
      evidence: 'U svojem spoju pokaži odakle H1 dobiva napajanje kada se kontakt Q1 zatvori.',
    },
    {
      title: 'Izvedi prvi program', minutes: 25,
      activity: 'U LAD-u dodaj obični kontakt I1 ispred zavojnice Q1 ili u FBD-u poveži ulaz I1 s izlazom Q1. Uključi S0 i pokreni simulaciju. Pritisni START na nacrtu, zadrži ga i otpusti. Prati ulaz, izlaz i lampicu.',
      evidence: 'Zapiši vrijednosti I1, Q1 i H1 za otpušteno, pritisnuto i ponovno otpušteno tipkalo.',
    },
    {
      title: 'Pronađi prekid', minutes: 20,
      activity: 'Spremi ispravan pokus. Uz S0 = 0 odspoji povrat H1, ponovno uključi S0 i ponovi pritisak. Usporedi pokazivač Q1 s lampicom, popuni dijagnostiku i vrati vod. Ponovi provjeru ispravnog spoja.',
      evidence: 'Objasni kako Q1 može biti uključen dok je H1 ugašena. Priloži trag ispravnog pokusa u Wordu.',
    },
  ],
  PLC02: [
    {
      title: 'Dva puta do iste zavojnice', minutes: 20,
      activity: 'Nacrtaj obični kontakt I2 ispred dviju paralelnih grana. Serijski uvjeti moraju vrijediti zajedno, a za paralelne je dovoljna jedna prohodna grana. U prvu granu upiši I1 (START), a u drugu Q1 (povratna informacija o izlazu). Prati put pri prvom pritisku i nakon otpuštanja.',
      evidence: 'Označi koja grana prvi put uključuje Q1, a koja ga zatim drži uključenim.',
    },
    {
      title: 'Spoji i izradi samodržanje', minutes: 25,
      activity: 'Uz isključen S0 složi sedam vodova spoja E-06. STOP je zatvoren u mirovanju pa otpušten daje I2 = 1. U zadanom jeziku izradi samodržanje. U LAD-u upotrijebi povratnu granu, a u FBD-u memorijski blok RS kojemu reset ima prednost.',
      evidence: 'Na dijagramu označi kako STOP prekida rad čak i kada je START pritisnut.',
    },
    {
      title: 'Provjeri prednost STOP-a', minutes: 25,
      activity: 'Pokreni simulaciju i očitaj redom početno stanje, pritisak START-a, otpuštanje START-a, pritisak STOP-a, oba tipkala zajedno te otpuštanje STOP-a uz pritisnut START. Za ispitivanje po koracima pauziraj, odaberi „Zadrži” za potrebna tipkala i zatim „Jedan ciklus”.',
      evidence: 'Za svih šest stanja upiši I1, I2, Q1 i H1. Zaokruži stanja koja dokazuju pamćenje i prednost STOP-a.',
    },
    {
      title: 'Usporedi LAD i FBD', minutes: 20,
      activity: 'Spremi vlastiti pokus i trag. Skiciraj isti uvjet u drugom jeziku ili ga ispitaj u zasebnom oglednom pokusu. Na svojem spoju provjeri učinak prekida povrata H1. Vrati vod i predaj jedno rješenje u zadanom jeziku.',
      evidence: 'Poveži povratni kontakt u LAD-u s pamćenjem bloka RS u FBD-u. Objasni po čemu se prekid povrata lampice razlikuje od pritiska na STOP.',
    },
  ],
  PLC03: [
    {
      title: 'Predvidi stanja lampica', minutes: 20,
      activity: 'Za S1 i S2 nacrtaj tablicu s parovima 00, 01, 10 i 11. Za H1 trebaju oba tipkala (AND), za H2 bilo koje (OR), a H3 svijetli kad je S1 otpušteno (NOT). Prije pokretanja popuni predviđanja.',
      evidence: 'Sačuvaj tablicu s tri predviđena izlaza u svakom od četiri retka.',
    },
    {
      title: 'Izvedi tri logička uvjeta', minutes: 25,
      activity: 'Spoji S1 na I1 i S2 na I2, a tri lampice na Q1, Q2 i Q3. Izradi po jedan uvjet za svaki izlaz. U LAD-u primijeni serijsku vezu, paralelnu vezu i negirani kontakt ili u FBD-u odgovarajuće logičke blokove.',
      evidence: 'Uz svaki izlaz u svojem dijagramu napiši koji uvjet predstavlja.',
    },
    {
      title: 'Ispitaj tablicu i pronađi razliku', minutes: 45,
      activity: 'Ispitaj sva četiri retka i usporedi očitanja s predviđanjem. Spremi izvorni pokus. U zasebnoj provjeri zamijeni OR uvjetom AND i pronađi redak koji razotkriva promjenu. Na izvornom programu ispitaj prekid povrata H2 dok je pritisnuto samo S2.',
      evidence: 'Dopuni tablicu opažanjima. Za isti par ulaza objasni kako razlikuješ promjenu programa od prekinutog voda.',
    },
  ],
  PLC04: [
    {
      title: 'Predvidi odgode', minutes: 20,
      activity: 'TON odgađa uključenje dok je ulaz neprekidno aktivan. TOF odgađa isključenje nakon prestanka ulaza. Na vremenskoj crti označi pritisak S1, otpuštanje nakon četiri sekunde te očekivana stanja H1 i H2.',
      evidence: 'Označi od kojeg događaja počinješ mjeriti svaku od dviju odgoda.',
    },
    {
      title: 'Postavi dva vremenska člana', minutes: 25,
      activity: 'Spoji S1 na I1, H1 na Q1 i H2 na Q2. Dovedi isti ulaz na TON od 3000 ms i TOF od 2000 ms. Pokreni dulji pritisak i prati vrijeme pokusa pri uključenju i nakon otpuštanja.',
      evidence: 'U tragu pronađi promjenu I1 i promjenu pripadnog izlaza. Izračunaj svaku odgodu.',
    },
    {
      title: 'Ispitaj prekid mjerenja', minutes: 45,
      activity: 'Otpusti S1 prije isteka TON-a i ponovi pritisak. Za TOF ponovno pritisni S1 dok odgoda isključenja još traje. Spremi osnovni pokus, zatim ispitaj TON od 1500 ms. U dijagnostici izvornog spoja očitaj Q2 i H2 jednu sekundu nakon otpuštanja uz prekinut povrat H2.',
      evidence: 'Usporedi dugi i kratki pritisak te oba praga TON-a. Navedi par očitanja koji pokazuje kvar voda.',
    },
  ],
  PLC05: [
    {
      title: 'Razlikuj stanje i događaj', minutes: 20,
      activity: 'Uzlazni brid je prijelaz s 0 na 1. Skiciraj jedan dugi pritisak S1, a zatim tri pritiska s otpuštanjem između njih. Označi bridove koje treba brojiti CTU.',
      evidence: 'Predvidi stanje brojila nakon svakog slijeda i označi trenutak trećeg događaja.',
    },
    {
      title: 'Izradi brojilo s resetom', minutes: 25,
      activity: 'Spoji S1 na I1 za brojanje, S2 na I2 za reset i H1 na Q1. Postavi prag CTU na 3. Pokreni brojanje, izvedi tri odvojena pritiska i pritisni reset.',
      evidence: 'U tragu označi prvi trenutak kada se Q1 uključio te stanje brojila i lampice nakon reseta.',
    },
    {
      title: 'Provjeri prag i kvar reseta', minutes: 45,
      activity: 'Provjeri jedan dugi pritisak, tri kratka pritiska i istodoban pritisak S1 i S2. Spremi osnovni pokus. U kopiji povećaj prag na 4 i zadrži treći pritisak. U dijagnostičkom pokusu s osnovnim pragom odspoji reset na I2 i provjeri što se događa nakon trećeg događaja.',
      evidence: 'Usporedi trenutak uključenja za pragove 3 i 4. Očitanjem I2 i Q1 obrazloži zašto reset u pokusu s kvarom ne djeluje.',
    },
  ],
  PLC06: [
    {
      title: 'Očitaj položaje krajnjeg prekidača', minutes: 20,
      activity: 'Na preklopnom kontaktu LS pronađi zajedničku stezaljku C, radni kontakt NO i mirni kontakt NC. Nacrtaj koji se par spaja u mirovanju i koji nakon aktiviranja. Predvidi I1 i I2 za oba položaja.',
      evidence: 'Zapiši dva ulazna para i označi koji označava aktiviran LS.',
    },
    {
      title: 'Izradi dopuštenje za rad', minutes: 25,
      activity: 'Spoji LS-NO na I1, LS-NC na I2 i S1 na I3. Izradi uvjet za Q1 koji uključuje H1 samo dok su aktivni LS i S1. Pokreni pokus i promatraj oba kontakta kada promijeniš položaj LS.',
      evidence: 'Usporedi očitanja I1 i I2 sa svojom skicom. Navedi u kojem položaju S1 može uključiti H1.',
    },
    {
      title: 'Provjeri gubitak dopuštenja', minutes: 45,
      activity: 'Ispitaj četiri kombinacije LS i S1. Zadrži S1 i otpusti LS. Spremi pokus. U kopiji prebaci dopuštenje s I1 na I2. Zatim na izvornom programu provjeri prekid voda LS-NO prema I1 pri aktivnom LS i pritisnutom S1.',
      evidence: 'Predaj četiri očitanja Q1 te objasni kako položaj LS, pogrešna adresa i prekinut vod utječu na H1.',
    },
  ],
  PLC07: [
    {
      title: 'Izradi detekciju i brojanje', minutes: 45,
      activity: 'Na PNP senzoru pronađi napajanje B1+, povrat B1− i signal B1-S. Spoji signal na I1, a tipkalo za reset S1 na I2. Izradi prikaz prisutnosti na H1 i brojanje dolazaka za H2 s pragom 3. Približi metu, zadrži je pa ukloni prije novog dolaska.',
      evidence: 'Očitaj I1, H1, brojilo i H2 pri prvom i trećem dolasku te nakon reseta.',
    },
    {
      title: 'Razlikuj prisutnost, prolazak i kvar', minutes: 45,
      activity: 'Zadrži jednu metu pet ciklusa. Nakon reseta izvedi pet zasebnih dolazaka i usporedi brojilo. Spremi izvorni pokus. Uz isključen S0 prekini povrat napajanja B1−, ponovno pokreni pokus i približi metu. Vrati spoj i ponovi ispitivanje.',
      evidence: 'Priloži očitanja za oba slijeda i objasni kako prekid napajanja senzora prepoznaješ na ulazu PLC-a.',
    },
  ],
  PLC08: [
    {
      title: 'Izradi dva kruga releja', minutes: 45,
      activity: 'Razdvoji krug zavojnice R1 (A1 i A2) od kruga njegova kontakta (11, 12 i 14). Spoji START na I1. Izradi program za Q1 i preko Q1 napajaj zavojnicu. Spoji H1 preko radnog kontakta 11–14. Uključi simulaciju i ispitaj pritisak i otpuštanje.',
      evidence: 'Nacrtaj oba kruga i zabilježi Q1, stanje releja i H1 prije i tijekom pritiska.',
    },
    {
      title: 'Razlikuj promjenu kontakta od kvara', minutes: 45,
      activity: 'Spremi ispravan pokus. Uz isključen S0 premjesti vod s 14 na mirni kontakt 12. Predvidi i ispitaj H1 prije i nakon pritiska. Vrati vod na 14, zatim u zasebnom pokusu prekini povrat zavojnice A2. Ponovi START i vrati početni spoj.',
      evidence: 'Usporedi tri spoja u tablici. Očitanjima objasni slučaj u kojem je Q1 uključen, a relej i H1 miruju.',
    },
  ],
  PLC09: [
    {
      title: 'Poveži upravljanje i poruke zaslona', minutes: 45,
      activity: 'U simulatoru spoji START, tipkalo STOP i B1 prema tablici spoja. Izradi pokretanje tipkalom START ili F1, prekid rada tipkalom STOP te zaustavljanje i reset brojila tipkom F2. Senzor na I3 broji dolaske. U poruke za rad i mirovanje umetni oznaku {N} za trenutačan broj.',
      evidence: 'Sastavi dvije poruke i zapiši uz koji ih uvjet očekuješ. Očitaj zaslon nakon dva odvojena dolaska.',
    },
    {
      title: 'Provjeri poruke i prednost naredbi', minutes: 45,
      activity: 'Pokreni tipkom F1 na panelu. Nakon dva dolaska pritisni simulirano tipkalo STOP i zapiši broj. Ponovno pokreni pa pritisni F2. Usporedi isti slijed na ugrađenom i izdvojenom zaslonu. Spremi pokus i provjeri odspojeni ulaz I2 uz F1.',
      evidence: 'Za STOP i F2 zabilježi Q1, poruku i broj komada. Objasni zašto F1 uz prekinut vod STOP-a ne može pokrenuti rad.',
    },
  ],
  PLC10: [
    {
      title: 'Samostalno puštanje pakiranja u rad', minutes: 90,
      activity: 'Dovrši upravljanje jednom stanicom za pakiranje. U novom radnom predlošku već su spojeni ulazi i pripremljeni vremenski član, brojilo, pamćenje alarma i poruke. Do 45. minute spoji izlaze Q1–Q4 s H1, H2, H3 i BZ te dopuni uvjete za prekid (M6), transport (Q1) i završetak (Q2). M4 označuje automatski transport, M10 ručni pomak, a M5 dosegnuti prag. U preostalom vremenu ispitaj ručni pomak tipkalom S1 i automatski rad sa SW1. Pričekaj dvije sekunde prisutnosti kutije pa pritisni START. Završi seriju od tri komada i spremi njezin trag, pa odaberi „Ponovi od početka”. U novoj seriji ukloni kutiju nakon prvog komada. Provjeri utišavanje tipkom F1, pripremu tipkom F2 i potrebu za novim START-om.',
      evidence: 'Spremi i prekinutu seriju. Za obje upotrijebi odgovarajuću tipku u odjeljku „Trag i provjera”. Za dijagnostiku predvidi stanja Q4 i BZ pri prekidu povrata zujalice. U jednom Wordovu izvještaju usporedi broj komada, Q1–Q4 i poruku TDE-a u trenutku završetka i prekida. Obrazloži zašto samo vraćanje kutije ne pokreće transport.',
    },
  ],
};

export function planFor(id: ExerciseId) {
  const number = Number(id.slice(3));
  const parts = activities[id].map((part, index, all) => ({
    ...part,
    label: all.length === 1 ? String(number) : number + '.' + (index + 1),
  }));
  return { number, parts, minutes: parts.reduce((sum, part) => sum + part.minutes, 0) };
}
