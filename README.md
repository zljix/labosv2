# Labos – virtualni laboratorij

Sve aktivne vježbe izvode se isključivo u simulatorima. IoT 2 nudi 84, a US 2 78 simuliranih dvosata po 90 minuta. U putanji IoT 2 nastavni su izvori povezani s vježbama i završnim projektima pet cjelina. Fizičke postaje iz ranijih izdanja više se ne nude za novo izvođenje ni dodjelu. Njihovi prethodno spremljeni radovi i ocjene ostaju u arhivi. U nastavku je povijest ranijih izdanja.

## Redovna nastava i održavanje

Vježbe se izvode izravno u redovnoj nastavi, bez zasebnog učeničkog ili školskog pilota kao uvjeta objave. Prije objave provode se automatizirane tehničke provjere. Uočene poteškoće prijavljuju se s oznakom vježbe, korakom, inačicom aplikacije i porukom pogreške; prema potrebi prilaže se anonimizirana kopija projekta. Ranije predaje i bodovi ostaju sačuvani.

## 30W · Upute za četvrti razred i arhiva PLC-a

[Pregled svih 162 dvosata](docs/revizija-dvosata.md) povezuje svaku vježbu s dokazom i postojećom rubrikom. Učenik prije rada vidi potrebne pojmove. Odjeljak „Kako usporediti rezultate” prikazuje polazni pokus, kontroliranu promjenu i provjeru dokaza. Za zajedničke teme US 2 dodana je veza s ranijim vježbama. [Pregled grane 27E](docs/R4-27E.md) objašnjava podrijetlo provjera za R4.

U obje aplikacije ostaje deset aktivnih vježbi R4. Arhivirani R5 ima zaseban pregled i izvoz. Spremljeni podaci i dotadašnje ocjene ostaju u evidenciji. Nema pretvorbe u R4 ni migracije baze.

### Provjere prije objave

- Uz Node 24 i Git pokreni `npm run test:review` za povezivanje plana, učeničkih uputa, pojedinačnih nalaza i bodova.
- `npm run check:sync -- ../labosv2` uspoređuje predane revizije HEAD dviju lokalnih kopija. Iz LabosaV2 navedi putanju do Labosa. Ne čita nespremljene promjene.
- GitHub Actions prije izgradnje školskog paketa i Pages izdanja uspoređuje Git stabla. Na PR-u traži istoimenu granu u drugom repozitoriju ili njegovu granu `main` ako par ne postoji. Na glavnoj grani uvijek uspoređuje s drugom glavnom granom. Za zajedničku promjenu pripremi obje istoimene grane prije otvaranja PR-ova. Ako se spajanja vremenski raziđu, nakon usklađivanja ponovi zaustavljenu provjeru.
- Uspoređuju se putanje, sadržaj i način zapisa. Iznimke su generirani `dist/`, dokumentacija u `docs/` i `.github/workflows/pages.yml` zbog različitih početnih revizija za provjeru nadogradnje. Razlika ili nedostupan drugi repozitorij prekidaju izgradnju na CI-ju. Lokalna izgradnja i rad učenika ne ovise o toj mrežnoj provjeri.

## Labos 0.19.0-beta.27 · PLC panel R4

U Labosu i školskom katalogu dostupan je samo panel R4. PLC-700 R5 ostaje u
[zasebnom PLC simulatoru](https://zljix.github.io/plcsimulator/). Raniji lokalni
R5 zapis možeš izvesti kao JSON otvaranjem stare poveznice na istom uređaju, a
spremljeni školski radovi ostaju u evidenciji bez novih R5 dodjela i predaja.

## Labos 0.19.0-beta.4 · Fizičke školske postaje

Etapa 29D dodaje školske dodjele za 27 dvosata na postaji iz Interneta stvari 2 i 36 iz Ugradbenih sustava 2. Uz mjernu tablicu učenik predaje izračun, obrazloženje i dokaze iz konkretne vježbe. Postupak pregleda i dopune nalazi se u [školskom priručniku](school/README.md).

## Labos 0.19.0-beta.3 · Školske dodjele četvrtog razreda

Etapa 29C povezuje 57 simuliranih dvosata Interneta stvari 2 te 36 simuliranih i šest PLC dvosata Ugradbenih sustava 2 sa školskim dodjelama. Učenik na drugom računalu može nastaviti iz prethodne zaključane IoT predaje ili otvoriti primjer s dvama mjerenjima. Postupak je opisan u [školskom priručniku](school/README.md).

## Labos 0.19.0-beta.2 · Školske dodjele trećeg razreda

Školsko izdanje 29B (0.19.0-beta.2) obuhvaća svih 38 dvosata Interneta stvari 1 i svih 38 dvosata Ugradbenih sustava 1. Upute za pokretanje i školsko bodovanje nalaze se u [školskom priručniku](school/README.md).

## Labos 0.18.0-beta.3 · Mjerenja i nastavak učeničkih projekata

U **Internetu stvari 2** otvori **Nastavi projekt iz I5** na početku I6. Prenose se tvoj model, API, program ORM-a i SQLite baza sa zapisima. Na drugom računalu možeš učitati izvezeni JSON prethodne vježbe. Isti postupak vrijedi između svih susjednih vježbi od I1 do I14. Za novu vježbu snimi vlastite pokuse A i B.

U putanjama za **3. razred** zabilježi očitanja uz sklop, predviđanje ADC-a, referentne točke ili stanje prototipa prije i nakon popravka. U V4.2 dopuni funkcije S1–S3 u svojoj biblioteci. Zatim provjeri kako isti kôd upravlja ventilom pri promjeni temperature u programu A i prema vremenskom rasporedu u B. Biblioteku možeš prenijeti u V4.3.

U **Ugradbenim sustavima 2**, u U9 pokreni zadani niz i zabilježi A. Povećaj histerezu na 10 lx, ponovi niz i zabilježi B. Usporedi broj preklapanja i vrijeme između promjene ulaza i izlaza releja. Zapisnik u Wordu prikazuje oba simulacijska traga.

## Labos 0.18.0-beta.2 · Službeno bodovanje za IoT 2 i US 2

Na školskoj instalaciji nove dodjele obiju putanja imaju rubriku od 10 bodova. Zabilježi pokus A, promijeni ulaz ili program, zabilježi B pa spremi školsku reviziju. U vježbi otvori **Moji bodovi** za rezultat po kriterijima.

U početnom izborniku otvori **Nastavne putanje**, zatim odaberi predmet za **4. razred**. Internet stvari 2 sadrži 20 vježbi. Ugradbeni sustavi 2 sadrže 15 vježbi i pristup postojećem PLC panelu. Šest je vježbi zajedničko, a svaki predmet čuva zaseban učenički rad.

Učenik može mijenjati program, pokrenuti pokus, usporediti rezultat sa zadanim kriterijima i spremiti rad u Word. U mrežnim vježbama provjerava svoj API pomoću simuliranog čvora i pregledava zapise u SQLite bazi. Pri školskoj predaji nastavnik pregledava zaključanu reviziju i dokument. U dijelu vježbi za 3. razred dostupne su mjerne sonde, proračun LDR djelila i dopunjavanje spoja.

## Izdanje 0.16.0-beta.15 · URS upute i mrežni preglednik u zasebnoj kartici

U URS laboratorijskoj vježbi gumb **Otvori u novoj kartici** prikazuje uputu, kriterije i spremljene podzadatke P1–P3 uz kôd u glavnoj kartici. U mrežnim vježbama isti gumb u prikazu **Mreža** izdvaja HTTP preglednik ili nadzornu stranicu MQTT-a i školske postaje. Obje kartice upravljaju istim pokusom. Spremi pokus za provjeru u glavnoj kartici.

Svih 17 laboratorijskih izvedbi URS, uključujući LV15B, sada daje do 10 pojedinačnih bodova. U vježbi otvori uvjete uz P1, P2 ili P3. Učenička i službena školska provjera izvode spremljene programe prema rubrici koja pripada zadatku.

Školski katalog ima 138 vježbi i varijanti u 388 izvedbi. Pri objavi nove vježbe nastavniku se odabire automatska provjera. Učeniku se uz rezultat prikazuju ostvareni bodovi po kriteriju i ocjena od 1 do 5. Najmanje 50 %, 65 %, 80 % i 90 % redom daju ocjene 2, 3, 4 i 5. Nastavnik može promijeniti pragove pri objavi.

U putanjama IoT i US zabilježi početni pokus (3 boda), izmijenjeni pokus (5 bodova) i odgovor na pitanje (2 boda). U laboratorijskim vježbama URS zasebno spremi programe P1, P2 i P3 (3, 3 i 4 boda). Gumb **Provjeri spremljene pokuse** daje probnu ocjenu. U školskoj dodjeli servis samostalno provjerava spremljenu reviziju. [Pregled kriterija po vježbi](https://zljix.github.io/labos/school-grading.html)

U izborniku **Vježbe → Zbirka** pretraži sve ugrađene projekte po nazivu, temi, pločici i jeziku. Za rad redom po predmetu odaberi **Internet stvari** (24 vježbe) ili **Ugradbeni sustavi** (25 vježbi), pa MicroPython ili Arduino. Uz vježbu možeš preuzeti pripadajući učenički Word i početne datoteke. [Otvori Labos](https://zljix.github.io/labos/) · [Razvojna objava](https://zljix.github.io/labosv2/)

U istom izborniku **URS** otvara izvorne radne listove LV01–LV16 i dodatnu LV15B. Svaka vježba povezuje početni program, simulaciju i tri izmjene koda. Učenik sprema svaku inačicu zasebno i kopira je u Word. LV16 koristi Structured Text, s virtualnim ulazima i izlazom motora.

Za dodjelu razredu i zaključavanje predaje instaliraj školski paket na poslužitelj s PHP-om i MySQL-om. Učenik prilaže popunjeni Word ili označava da dokazi nedostaju. Nastavnik može pregledati predanu reviziju i otvoriti novi pokušaj za dopunu. Pri nadogradnji postojeće instalacije primijeni migraciju 009. [Preuzmi školski ZIP](https://zljix.github.io/labos/paketi/Labos_IoT_US_skolska_predaja.zip) · [Upute za instalaciju](school/README.md)

> **0.16.0-beta.2 — Arduino offline (eksperimentalno):** glavno sučelje može
> prevesti novi Uno/Nano program bez mreže nakon jednokratne pripreme paketa.
> Izvori i licence dostupni su u dijalogu prevoditelja. Školsko bodovanje i
> ESP32-S3 C++ ostaju na postojećem postupku. Pilot fizičkih uređaja nije potvrđen.
> Prevođenje sada učitava samo potreban alat u zaseban kratkotrajni proces.
> Datoteke se provjeravaju prije prijenosa u radni proces, bez dodatnog kopiranja.
> Sučelje prikazuje korak i trajanje; Chrome na fizičkom iPhoneu još zahtijeva ponovnu provjeru.
> Distribucija: [objašnjenje](prototypes/avr-offline/DISTRIBUTION.md).

# Novo izdanje: 0.15.7-beta.1 · 25H

Pretraživanje svih datoteka projekta, preglednije pomoćne datoteke i zatvaranje otvorenih kartica bez brisanja sadržaja. Sačuvana je navigacija tipkovnicom, pristup svim datotekama i format izvoza. [Opseg i provjere](docs/STAGE25H_DATOTEKE_I_KARTICE.md).

## Prethodno izdanje 0.15.6-beta.1 · 25G

Električne postavke komponenti odvojene od sklopivog položaja, čitljivije kontrole i pripadajuća dijagnostika. [Opseg i provjere](docs/STAGE25G_SVOJSTVA_KOMPONENTI.md).

## Prethodno izdanje 0.15.5-beta.1 · 25F

Manji offline paket uz provjerenu jednakost dijeljenih datoteka. [Opseg i provjere](docs/STAGE25F_MANJI_OFFLINE_PAKET.md).

## Prethodno izdanje 0.15.4-beta.1 · 25E

Pregled offline paketa, sigurno uklanjanje zastarjelih verzija i zaseban oporavak od ograničenja prostora. Aktivna i nova preuzeta verzija te paketi otvorenih kartica ostaju zaštićeni; učenički projekti ne brišu se. [Opseg i provjere](docs/STAGE25E_OFFLINE_PROSTOR.md).

## Prethodno izdanje 0.15.3-beta.1 · 25D

Napredak provjere offline paketa, konkretne poruke pogrešaka i ograničeno ponavljanje neuspjelog preuzimanja uz obveznu SHA-256 provjeru. [Opseg i provjere](docs/STAGE25D_OFFLINE.md).

## Prethodno izdanje 0.15.2-beta.1 · 25C

Čitljiviji sklop i kôd, prelamanje redaka i poboljšano dodavanje komponenti. [Opseg i provjere](docs/STAGE25C_CITLJIVOST.md).

## Prethodno izdanje 0.15.1-beta.1 · 25B

Prilagodljiv raspored sklopa i kôda, upute uz rad, sklopiv izlaz, pregled varijante prije otvaranja i sažeti školski statusi. [Opseg i provjere uređenja](docs/STAGE25B_RADNI_PROSTOR.md).

## Prethodno izdanje 0.15.0-beta.1 · 25A

Školski C++ prevoditelj za Uno, Nano i ESP32-S3, dostupan u repozitoriju **labos**. Upute: [STAGE25A_SKOLSKI_PREVODITELJ.md](docs/STAGE25A_SKOLSKI_PREVODITELJ.md). Školsko prevođenje zahtijeva konfiguriranu PHP/MySQL instalaciju i Linux radni proces; GitHub Pages ostaje statički laboratorij.

## Arhiva školskog laboratorija (24Q i ranije)

**0.14.15-beta.1 · etapa 24Q · sučelje i upute po varijanti · objavljena web beta.**

Čitljiviji školski paneli, sklop ispred ulaznih kontrola, pretraživ katalog, istraživačka kopija i završne upute prema načinu rada. Svih 67 URS varijanti ima vlastite upute uz očuvanje ranijih odgovora. [Provedene dorade, provjere i preostali vizualni prihvat/pilot](docs/STAGE24Q_PLAN_I_PROVJERA.md). [Web laboratorij 24Q](https://zljix.github.io/labos/) je objavljen. [Dokaz objave i provjera](docs/stage24q-evidence/publication.json). Prošlo je 393 lokalnih testova, ciljani 24Q CI i javna nadogradnja iz 24P uz očuvan projekt. Potpuna školska regresija još traje; web objava nije potvrda punog prihvata instalacijskog paketa ni učeničkog pilota.

**Tehnički prihvat 24P:** [Završne provjere i paket](https://github.com/zljix/labos/actions/runs/44105942453) potvrđuju svih 273 očekivanih ishoda, 79 nepromijenjenih prethodnih rubrika i 15 novih izoliranih C++ prijevoda za S3, Uno i Nano. Prošli su PHP/MySQL tokovi dugih Unicode identiteta, zaključavanja i dorade, oba radio čvora, ranije obitelji, pokus s 30 simuliranih učenika, izvještaji i povrat sigurnosne kopije. [Sažetak i otisak provjeravača](docs/stage24p-evidence/acceptance-summary.json). Stvarni školski pilot ostaje otvoren.

## Povijest prihvata

**Prihvat 24O:** [Završne provjere i paket](https://github.com/zljix/labos/actions/runs/44068540213) prošli su svih 53 koraka. Potvrđeno je 56 ciljanih izvedbi, 15 ponovljenih referentnih izvedbi, pet zasebnih zaključanih V dodjela te očuvanje svih 74 prethodnih rubrika. Prošle su ranije obitelji, 30 simuliranih učenika, izvještaji i povrat sigurnosne kopije. [Sažetak](docs/stage24o-evidence/acceptance-summary.json) i [izvornost instalacijskog paketa](docs/stage24o-evidence/installer-integrity.json).

**Prihvat 24N:** [Završne provjere i paket](https://github.com/zljix/labos/actions/runs/44052504254) potvrđuju 253 ciljane izvedbe, 48 neovisnih C++ prijevoda i 16 zaključanih školskih dodjela. Prošli su svi ciljevi, ranije obitelji, 30 simuliranih učenika, izvještaji i povrat kopije. [Sažetak](docs/stage24n-evidence/acceptance-summary.json) i [izvornost instalacijskog paketa](docs/stage24n-evidence/installer-integrity.json).

**Prihvat 24M:** [Završne provjere i paket](https://github.com/zljix/labos/actions/runs/44037558293) povezuju 60 ciljanih provjera, 24 zasebna C++ prijevoda obaju čvorova i četiri zaključane radijske dodjele s isporučenim provjeravačem. Potvrđeni su svih 16 mješovitih parova, ranije obitelji, 30 simuliranih učenika, izvještaji i povrat kopije. [Sažetak i otisak provjeravača](docs/stage24m-evidence/acceptance-summary.json).

**Prihvat 24L:** [Završni prihvat i paket](https://github.com/zljix/labos/actions/runs/43981733195) potvrđuju 162 ciljane izvedbe, 48 neovisnih C++ prijevoda i 16 zaključanih MAX30102 dodjela. Ranije obitelji, računi, izvještaji, povrat kopije i pokus s 30 simuliranih učenika potvrđeni su na bajtno istom programu i provjeravaču. [Sažetak i podrijetlo dokaza](docs/stage24l-evidence/acceptance-summary.json).

**Prihvat 24K:** [Završne provjere](https://github.com/zljix/labos/actions/runs/43968133436) potvrđuju sva četiri cilja, 238 ciljanih izvedbi, 72 neovisna C++ prijevoda i 24 zaključane RTC/SD dodjele kroz pravi PHP/MySQL. Prošli su ranije obitelji, pokus s 30 učenika, izvještaji i povrat sigurnosne kopije. [Sažetak dokaza](docs/stage24k-evidence/acceptance-summary.json) povezuje rezultate s isporučenim provjeravačem.

**Prihvat 24J:** [Završne provjere](https://github.com/zljix/labos/actions/runs/43959526722) potvrđuju sva četiri cilja, 234 ciljane izvedbe, 72 neovisna C++ prijevoda i 24 stvarne školske dodjele, zaključavanje te očuvanje ranijih predaja. Isti provjeravač isporučen je u školskom paketu. [Sažetak dokaza](docs/stage24j-evidence/acceptance-summary.json).

**Prihvat 24I:** [Završne provjere](https://github.com/zljix/labos/actions/runs/43949417346) povezuju sva četiri cilja i 24 neovisna C++ prijevoda s konačnim provjeravačem: osam službenih dodjela, ispravne cijele OLED brojke, dva vala po 30 predaja bez dvostrukih rezultata, izvještaji i povrat sigurnosne kopije. [Sažetak dokaza](docs/stage24i-evidence/acceptance-summary.json).

**Prihvat 24H:** [GitHub Actions](https://github.com/zljix/labos/actions/runs/43937992501) potvrđuje sva četiri cilja, 96 neovisnih C++ prijevoda, 32 zaključane dodjele, PHP/MySQL, izvještaje, povrat kopije i pokus s 30 simuliranih učenika. Programske datoteke provjeravača bajtno odgovaraju prihvaćenoj izgradnji.

[Završni prihvat 24G](https://github.com/zljix/labos/actions/runs/43925558604) potvrđuje sva četiri cilja, 36 neovisnih C++ prijevoda, 12 zaključanih dodjela, pravi PHP/MySQL, izvještaje, povrat kopije i pokus s 30 simuliranih učenika. Provjereno je svih 880 datoteka iz inventure paketa; programski izvor odgovara prihvatu.

Prethodna 23F PHP/MySQL integracija prošla je u [GitHub Actionsu](https://github.com/zljix/labos/actions/runs/43738711916). Provjere izvještaja i administracije vode se zasebno u [izvješću 23H](docs/stage23h-reports-administration.md).

Nastavak postojećeg ESP32 MicroPython / Arduino laboratorija za školski sustav s PHP-om i stvarnim MySQL-om. Polazište je [labos 0.12.9](https://github.com/zljix/labos/tree/3c4a281c10282d63b2742280f69aadbc08d7ae1e), uključujući posljednje dorade vodova.

[Web laboratorij](https://zljix.github.io/labos/) · [Školski račun](https://zljix.github.io/labos/school.html#account) · [Upute za instalaciju](school/README.md) · [Bodovanje i dokazi 23E](docs/stage23e-grading.md)

[Neovisni prihvat 24F](https://github.com/zljix/labos/actions/runs/43915429891) potvrđuje sva četiri cilja i 67 novih prijevoda. [Školski prihvat 24F](https://github.com/zljix/labos/actions/runs/43916966742) potvrđuje identičan programski izvor, PHP/MySQL, bodove, zaključavanje, 30 simuliranih učenika, izvještaje i paket.

## Sačuvano iz 24O

- Pet zasebnih uvodnih MicroPython zadataka V1–V5 sa službenim bodovima 3 + 5 + 2, revizijama i zaključanom predajom.
- **268/268 URS kombinacija + 5/5 uvodnih zadataka**, s odvojenim evidencijama i izvornim početnim projektima za učenika.
- Vlastiti odaziv V2 od 300 ms; puni ADC/PWM; svježi AHT10, stvarni OLED 128×64 sa slobodnim rasporedom redaka te oba smjera histereze.
- [Uvjeti, opseg i nadogradnja](docs/stage24o-introductory.md). Nema nove SQL migracije. Tehnička regresija 24P je dovršena; stvarni školski pilot ostaje otvoren.

## Sačuvano iz 24N

- Četiri nove rubrike: tipkalo i LED kroz SN74LVC2T45 te BMP280 i OLED128×32 kroz automatski I2C pretvornik.
- **268/268 kombinacija**: svih 67 postojećih URS varijanti na MicroPythonu, S3 C++, Unu i Nanu ima verzioniranu službenu provjeru. U 24N uvodne V1–V5 još su bile zasebne lokalne provjere; 24O dodaje njihove školske rubrike.
- Stvarne odvojene naponske domene, DIR, valjan podatkovni kanal, novi senzorski prijenosi i primljena OLED memorija određuju bodove 3 + 5 + 2.
- Postojeći programi i njihova vremena ostaju sačuvani. [Uvjeti, opseg i nadogradnja](docs/stage24n-levels.md). Nema nove SQL migracije.

## Sačuvano iz 24M

- Službeno bodovanje stvarnog TX/RX para: oba izvora i sklopa, SPI, radio ACK/retry i dovršeno RX čitanje.
- **252/268 kombinacija**: 63 URS varijante na četiri glavna cilja; drugi čvor može biti bilo koji od sva četiri cilja.
- Normalna veza, izgubljeni ACK i podatkovni pokušaji, blokada/MAX_RT te obnovljeni pokus. Kriteriji 3 + 5 + 2 boda.
- [Uvjeti, opseg i nadogradnja](docs/stage24m-radio.md). Nema nove SQL migracije; radio posao ima rezervaciju od 300 s za prevođenje oba čvora.

## Sačuvano iz 24L

- Četiri rubrike za registre i shutdown, sirove RED/IR uzorke, frekvenciju sintetskog signala te pun FIFO i oporavak.
- **248/268 kombinacija**, odnosno 62 URS varijante na sva četiri cilja; svih 65 ranijih rubrika ostaje neizmijenjeno.
- Stvarni I2C prijenosi i novi šestobajtni uzorci; promjene kontakta i frekvencije te provjerena pražnjenja FIFO-a. Nema medicinskog mjerenja.
- [Točni uvjeti, provjere i nadogradnja](docs/stage24l-optical.md). Nema nove SQL migracije.

## Sačuvano iz 24K

- Šest rubrika za RTC čitanje/bateriju, CH/WP/RAM, TM1637 sat, SD boot sektor, FAT16 dopisivanje i RTC CSV zapisivač.
- **232/268 kombinacija**, odnosno 58 URS varijanti na sva četiri cilja; svih 59 ranijih rubrika ostaje neizmijenjeno.
- Bodovi iz dovršenih RTC bajtova, stvarnih SPI sektora, sadržaja datoteka i primljenih segmenata; provjera čuva početne SD podatke i prijelaz preko 512 bajtova.
- [Točni uvjeti i nadogradnja](docs/stage24k-storage.md). Nema nove SQL migracije.

## Sačuvano iz 24J

- Šest rubrika i 24 nove kombinacije: **208/268**, odnosno 52 URS varijante na sva četiri cilja.
- ILI9341 grafika i četiri rotacije; XPT2046 sirovi kanali, izmjerena kalibracija, dodirno tipkalo i rotacije dodira.
- Stvarni SPI povratni bajtovi, primljeni fizički TFT pikseli i struja LED-ice; zasebni negativni pokusi za svaki kriterij.
- [Točni uvjeti, provjere i nadogradnja](docs/stage24j-touch.md). Nema nove SQL migracije.

## Novo u 24I

- Dvije rubrike za regulator AHT10 → OLED → servo i meteorološku stanicu BMP180/BMP280/AM2320/OLED.
- **184/268 podržanih kombinacija**: 46 URS varijanti na sva četiri cilja.
- Nova dovršena očitanja, neovisne promjene senzora, stvarni OLED pikseli i servo impulsi; oba smjera histereze i granični AHT10 uzorci.
- Kriteriji 3 + 5 + 2, rokovi, fontovi i tolerancije vidljivi su prije rada. Ranija 51 rubrika ostaje neizmijenjena.
- [Opseg, provjere i nadogradnja](docs/stage24i-environment.md). Nema nove SQL migracije. Slijedi 24J: ILI9341 i dodir.

## Sačuvano iz 24H

- Osam novih rubrika za OLED 128×32, LCD1602, TM1637 segmente i programsko vrijeme, ST7735 grafiku/rotaciju te BMP280 SPI i instrument.
- **176/268 podržanih kombinacija**: 44 varijante na sva četiri cilja.
- Bodovi slijede primljene piksele, DDRAM/CGRAM znakove, segmentne bajtove/ACK i nova dovršena SPI mjerenja. Instrument prati promjenu okoliša i povrat.
- Postojeći rasporedi teksta zadržani su po cilju, kriteriji 3 + 5 + 2 i tolerancije vidljivi su prije rada; ranije 43 rubrike ostaju neizmijenjene.
- [Opseg, provjere i nadogradnja](docs/stage24h-displays.md). Nema nove SQL migracije. Slijedi 24I: meteorološka stanica i regulator.

## Sačuvano iz 24G

- Tri nove rubrike: broj koraka i smjer, svih pet mikrostep načina te ENABLE/RESET/SLEEP.
- **144/268 podržanih kombinacija**: 36 varijanti na sva četiri cilja.
- Bodovi proizlaze iz valjanih STEP bridova, MS pinova, translatora, pobude i idealnog pomaka motora. ENABLE isključuje mostove dok translator ostaje aktivan; RESET ne referencira osovinu.
- Kriteriji 3 + 5 + 2 boda, rokovi, stanke i tolerancije vidljivi su prije rada. Ranijih 40 rubrika i zaključane predaje ostaju sačuvani.
- [Opseg, dokazi i nadogradnja](docs/stage24g-steppers.md). Nema nove SQL migracije. Sljedeća je etapa 24H.

## Sačuvano iz 24F

- Sedam novih rubrika za relej, aktivnu i pasivnu zujalicu, SG90, jedan i dva L298N kanala te istodobni servo/motor/ton.
- **132/268 podržanih kombinacija**: 33 varijante na sva četiri cilja.
- Stvarni kontakti i struja, ton i tišina, servo impulsi, potpisani prosječni napon, PWM te odvojeno kočenje i slobodno zaustavljanje.
- Tri ciklusa uz objavljene tolerancije; privatna promjena energetskog napona i stvarni sukobi AVR timera. Kriteriji 3 + 5 + 2 boda vidljivi su prije rada.
- [Opseg, dokazi i nadogradnja](docs/stage24f-actuators.md). Nema nove SQL migracije. Sljedeća je etapa 24G.

## Sačuvano iz 24E

- Šest novih rubrika: sirovi CLK/DT/SW, dekoder i brojač, poskakivanje, NEC impulsi, IR → LED i stvarni TX/RX put.
- **104/268 podržanih kombinacija**: 26 varijanti na sva četiri cilja.
- Odvojeni fizički položaj i programski brojač; stvarni PWM, kratki/dugi pritisak, repeat, 0/100 %, pogrešan okvir i obnova optičke putanje.
- Upute, rokovi, tolerancije i kriteriji 3 + 5 + 2 boda vidljivi su prije rada. Ranije rubrike i zaključane predaje ostaju sačuvane.
- [Opseg, dokazi i nadogradnja](docs/stage24e-events.md). Nema nove SQL migracije. Sljedeća je etapa 24F.

## Sačuvano iz 24D

- Sedam novih rubrika za AM2320, DHT11/DHT22, pogreške DHT-a te tri DS18B20 varijante.
- **80/268 podržanih kombinacija**, odnosno 20 varijanti na sva četiri cilja.
- Stvarni prijenosi, ROM identiteti, dovršene pretvorbe, razlučivost 9–12 bita, CRC, pogreške i oporavak.
- Upute, jedinice, rokovi, tolerancije i raspodjela 3 + 5 + 2 boda vidljivi su prije rada.
- [Opseg, provjere, ograničenja i nadogradnja](docs/stage24d-sensors.md). Nema nove SQL migracije. Sljedeća etapa je 24E.

## Sačuvano iz 24C

Osam rubrika za puni ADC/PWM, NTC, TEMT6000, joystick, plamen, zvuk, LM35/NTC i dva potenciometra s tipkalima ostaje neizmijenjeno. Digitalni prag i puni PWM imaju zasebne identitete. [Opseg i provjere 24C](docs/stage24c-analog.md).

## Sačuvano iz 24A–24B

- Šest novih rubrika zamrzava upute, kriterije, scenarije, rokove, tolerancije, izvršne profile i ograničenja. Rezultat pripada točnom poslu, pokušaju, reviziji i uvjetima.
- ESP32-S3 C++ izvodi spremljeni izvor kroz izolirani Clang 19.1.7 / Binaryen 120 i funkcionalni WASM profil. Ulazni učenikov artefakt ne određuje bodove.
- **24/268 podržanih kombinacija**, šest obitelji na sva četiri cilja. Stare rubrike i predaje ostaju sačuvane; uvodne V1–V5 i dalje imaju samo lokalnu provjeru.
- [Opseg, dokazi, instalacija i ograničenja](docs/stage24ab-contract.md).

## Sačuvano iz 23I

- Povijesni obrazac školskog pilota povučen je iz aktivnog sučelja.
- Razvojni pokus s 30 učenika i jednim nastavnikom: tri vala po 30 spremanja, pregled svakih 5 s, drugo računalo, zastarjela revizija i 30 zaključanih predaja.
- Dva privatna provjeravača neovisno izvršavaju završne snimke; bodovi, izvori i hashovi uspoređuju se s nastavničkim pregledom i izvozom.
- Usklađene oznake izdanja i ispravljena HTTPS provjera koja je još očekivala 23B.
- [Postupak, mjere i otvoreni školski prihvat](docs/stage23i-pilot.md). Razvojni rezultat ne proglašava stvarni školski pilot dovršenim.

## Sačuvano iz 23H

- Postignuća po razredu, učeniku i dodjeli: zaseban aktualni rad i zaključana predaja za evidenciju.
- Cijeli odabir u CSV-u te projektni ZIP-ovi s izvorima, sklopovima, oba radio čvora i početnim medijima.
- Komentari i nastavničke korekcije uz točnu reviziju, razlog, autora i vrijeme; automatski rezultat ostaje čitljiv.
- Zabilježeni izbor druge zaključane predaje i povrat na posljednju predaju.
- Arhiviranje školske godine, konfigurabilno CLI čuvanje međurevizija, privatne dosljedne kopije i transakcijski povrat u praznu bazu.
- Migracija 007; [postupak, granice i provjere 23H](docs/stage23h-reports-administration.md).

## Sačuvano iz 23G

- [Pregled podrške bodovanja](https://zljix.github.io/labos/school-grading.html) s pretragom i filtrima po obitelji, cilju i statusu te CSV/JSON registrom svih **268 kombinacija**.
- **18 podržanih kombinacija**: šest rubrika na MicroPython S3, Uno i Nano. Dodane su LED 250/750 ms, LM35 i BMP180; ranije tri rubrike ostaju sačuvane.
- Preostalih **250 kombinacija** ima jasno objašnjenje nepodržanog službenog bodovanja i pripremne kriterije. V1–V5 vode se zasebno s lokalnim provjerama.
- Katalog pri objavi prikazuje podršku za svaki cilj. Dodijeljena vježba pokazuje je li službena provjera stvarno uključena.
- Postojeće inačice rubrika `23E.1` ostaju izvršive; nove koriste `23G.1`. Nema nove migracije ni prepisivanja ranijih predaja.
- [Opseg, postupak nadogradnje i provjere 23G](docs/stage23g-grading-matrix.md).

## Sačuvano iz 23F

- **Završi i zaključaj vježbu** dovršava autosave i prikazuje završni sažetak točne revizije, bodove i neostvarene kriterije.
- Jedna transakcijska predaja po pokušaju; dva klika ili izgubljeni odgovor ne stvaraju duplikate. Kasno spremanje ne mijenja zaključanu snimku.
- Bodovanje može završiti nakon zaključavanja. Rezultat ostaje uz izvorni rad i ne prelazi na novu doradu.
- Nastavnik uz razlog dopušta **novi povezani pokušaj**. Prethodna predaja i njezini bodovi ostaju sačuvani.
- Učenik i nastavnik pregledavaju povijest pokušaja. Pregled razreda odvojeno prikazuje aktualni rad i posljednju zaključanu predaju.
- Migracija 006 i paket za nadogradnju s 23E. [Postupak, provjere i granice 23F](docs/stage23f-submissions.md).

## Sačuvano iz 23E

- Tri izričito odabrane automatske rubrike: **tipkalo → LED**, **analogni prag → LED** i **BMP280 I2C**; MicroPython S3 te Uno/Nano C++.
- Neovisno izvođenje spremljene snimke, red poslova i potvrđeni bodovi po kriteriju. Novi Arduino izvor prevodi se u izoliranom lokalnom alatu.
- Učenik vidi bodove uz točnu reviziju; nastavnik ih vidi u pregledu razreda i povijesti snimki. Zakašnjeli rezultat ne mijenja bodove novijeg rada.
- Tehnička pogreška, čekanje i nepodržana provjera čuvaju prazne bodove. Stare opisne rubrike ne mijenjaju se.
- Analogni pilot ima zasebne upute za digitalni prag; početni PWM program treba prilagoditi. Zaključavanje i dopuštena dorada dostupni su u 23F.

[Upute za uključivanje provjeravača](school/README.md#23e--automatsko-bodovanje-pilota) · [Podrška, dokazi i granice 23E](docs/stage23e-grading.md)

## Što je izvedeno u 23D

- Učenik otvara ili nastavlja isti poslužiteljski pokušaj dodijeljene vježbe. Drugo računalo dobiva posljednju potvrđenu snimku.
- Automatsko spremanje nakon 3 sekunde mirovanja i najkasnije nakon 15 sekundi neprekinutog uređivanja. Status jasno razlikuje lokalne izmjene, slanje i potvrđenu reviziju.
- Nepromjenjive radne revizije čuvaju izvor, sklop, odgovore, početne medije i oba radio čvora. Ponovljeni isti zahtjev ne stvara novu reviziju.
- Dvije kartice ili uređaji ne prepisuju noviju reviziju. Sukob otvara usporedbu; učenik izričito odabire poslužiteljsku ili svoju lokalnu verziju. Ranije snimke ostaju dostupne.
- **Pregled razreda → Školski pregled rada** dohvaća učenike i stanja odabrane vježbe svakih 5 sekundi, uključujući nezapočete radove, vrijeme spremanja i reviziju.
- Nastavnik čita izvore, odgovore, veze i povijest bez pokretanja koda. Za pokus otvara zasebnu lokalnu kopiju koja ne može promijeniti učenički pokušaj.
- Migracija 004 i paket za nadogradnju s 23C. Popravljen je i prijenos praznih objekata svojstava u starijim zamrznutim predlošcima.

Prijava, uloge, razredi, CSV uvoz, pozivni kodovi i nepromjenjive inačice zadataka iz 23B/23C ostaju dostupni. Prava se ponovno provjeravaju svakim zahtjevom. Objavljeni planirani maksimum rubrike nije osvojeni broj bodova.

## Sačuvani temelj 23A

- Paket za Apache s javnim `web/` korijenom, privatnom konfiguracijom i CLI inventurom.
- Stvarna provjera PHP/PDO/MySQL preduvjeta, InnoDB-a, utf8mb4 i ograničenih ovlasti.
- Odvojeno izvršavanje jednog MicroPython i jednog AVR tipkalo/LED zadatka, uz ponovno prevođenje novog Arduino izvora.
- Probna rubrika na temelju ponašanja sklopa, zanemarivanje klijentskih bodova i odbijanje zastarjelih programa.
- Školska statusna stranica, zasebna Pages putanja i automatska izgradnja školskog ZIP-a u Actions.
- Odvojena lokalna pohrana v2; izvorni projekti labosa prenose se izričitim ZIP/JSON uvozom.

**386/386 ciljanih testova**, **6/6 neovisnih compiler/runtime pokusa** i **4/4 skupne HTTPS provjere**; svih 191 web resursa provjereno je bajtno na Apacheu. Stari ZIP iz 22I ponovno se otvara i izvodi. [Točne inačice, granice i otvorene provjere](docs/stage23a-school.md).

Središnje spremanje dodijeljenih vježbi i nastavnički pregled sada su dostupni na školskom poslužitelju. Službeni bodovi dostupni su za svih 67 URS varijanti na sva četiri cilja (268 kombinacija); zaključavanje i dopuštena dorada dostupni su u 23F. Probni rezultati 23A zadržavaju oznaku `feasibility-only`. GitHub Pages služi web simulator i javni prikaz školskog izdanja; prijava zahtijeva školski PHP/MySQL poslužitelj.

## Pokretanje i izgradnja

U klonu koristi Node.js 24. Jednom izgradi lokalnu aplikaciju. Pokretač provjerava sadržaj paketa prije svakog otvaranja.

```sh
npm ci
npm run build
node start-local.mjs
```

U raspakiranom lokalnom ZIP-u dovoljan je Node.js 22+ i pokretanje bez mreže. Otvori http://127.0.0.1:4173/. Windows: `Pokreni.cmd`. Učenički projekti spremaju se u pregledniku; pri prelasku s labos na labosv2 prenesi rad ZIP/JSON izvozom.

Za razvoj i školski paket koristi Node.js 24 LTS:

```sh
npm ci
npm run build:school
```

Naredba izrađuje `release/Labos_0.16.0_26N_Skolski.zip`. Isto izdanje dostupno je i za [preuzimanje sa stranice Labosa](https://zljix.github.io/labos/paketi/Labos_IoT_US_skolska_predaja.zip). Apache smije posluživati samo `web/` iz tog paketa. [Linux, Windows, privatna konfiguracija, migracije i početni administrator](school/README.md).

```sh
LAB_BASE_PATH=/labos/ npm run build:pages
npm run test:pages
```

Za glavnu objavu koristi `/labos/`, a za razvojnu `/labosv2/`. GitHub Actions postavlja putanju prema nazivu repozitorija. Obična i školska izgradnja koriste `/`. Za Pages u postavkama repozitorija odaberi **Settings → Pages → Source: GitHub Actions**. PHP se ne izvršava na Pagesu.

## Provjere i nastavak razvoja

```sh
npm run build:school-grader
npm run test:school
npm run test:school-package
npm run test:school-catalog
npm run test:school-events
npm run test:school-events-api
npm run test:school-levels
npm run test:school-levels-api
npm run test:school-sensors
npm run test:school-sensors-api
npm run test:school-coverage
npm run test:school-grading-expanded
npm run test:school-sync
npm run test:school-finish-ui
npm run test:school-submissions
npm run test:school-reports
npm run test:school-reports-api
npm run test:routing
npm test
```

`npm run test:school-accounts` dodatno koristi stvarni PHP i praznu zasebnu MySQL bazu `labosv2_test_*` s ograničenim računom. Potrebne testne varijable i postupak opisani su u školskim uputama. `test:school-work` i `test:school-work-ui` provjeravaju i API te stvarne React komponente uz zasebne prazne baze. Iste provjere pokreću se u Actionsu uz vlastiti MySQL servis; testna baza nikada nije školska evidencija.

Neovisna provjera traži Linux, Bubblewrap i dopuštene korisničke prostore. Za potpuno novi AVR izvor treba unaprijed pripremljeni zaključani alatni lanac; postupak je u školskim uputama. Nema nesigurnog zamjenskog izvođenja bez izolacije. Privatni radnik 23E koristi ograničenje virtualnog adresnog prostora po procesu. Ukupni cgroup limit i školsko opterećenje ostaju provjere prije stvarnog učeničkog pilota.

Dosadašnjih 18 URS tema, 67 varijanti po cilju i 268 kombinacija ostaje u simulatoru. Probno bodovanje 23A ne znači da je svih 268 kombinacija službeno vrednovano. Izvorne LV1/LV2 i V1–V5 ostaju zasebne.

[Ranije razvojne etape i upute](docs/history-before-labosv2.md). MIT licencija za aplikaciju; licence vanjskih jezgri i biblioteka sačuvane su u projektu.
