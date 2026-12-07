# R5.1 – zamrznuti ugovor R4 i početak R5 profila

Polazište Labosv2: `a1affa248dc1311d91a9d48eeed44c03328b9d65` (spojeni PR #24).
Izvor R5: zljix/plcsimulator `33542e06db03c3dd8a90daf7209edf42e89761ea`, verzija 0.55.

## Namjena

Ovo nije aktiviranje R5 za učenike. Postojeći parser, runtime, bodovanje, katalog, SQL, nacrti i školsko izdanje ostaju neizmijenjeni. Kopija u src/plc/legacy/r4 sadrži identične Git blobove iz polazišta, s lokalnim relativnim uvozima; služi kao zamrznuti izvršivi orakul za v1 i kasnije kao kompatibilni put za R4. Ne uređivati je tijekom migracije R5.

Regresijski test obuhvaća PLC01–PLC05 i PLC10, LAD i FBD, sve stare scenarije, ponovljeno izvršavanje, usporedbu bodova, prekid H1 i nepotpune odgovore. Posebno čuva serije i packing radni list iz PR #24. Testovi ulaze u postojeći npm run test:plc i školski CI.

## R5 profil – izolirani temelj

Svih 76 oznaka prednjih priključnica jednako je; 56 koordinata jednako je, a 20 priključnica tipkala i trošila pomaknuto je s y=255 na y=309. panel-r5.json preuzima koordinate data.ports iz verzije 0.55; opis i boje zasad su naslijeđeni iz R4. R5 grafički prikaz još nije ugrađen.

R5 profil odvaja glavno napajanje, S0 i zaštitu; prikazuje I1–I8 i Q1–Q4 uz Siemensove adrese, AI0/AI1 na IW64/IW66 i idealizirani raspon 0–10 V → 0–27648. HMI ACK i RESET odvojeni su od fizičkih signala. Funkcija solveR5Circuit koristi postojeći solver električnih veza, uz eksplicitnu zaštitu i analogni prikaz. Nije izvršavanje R5 LAD/FBD programa; nije verifikacija stvarnog TIA/PLCSIM sustava. Pravilo poništavanja zaštite tek treba uskladiti s cijelim korisničkim sučeljem R5.

## Sljedeća integracijska kontrola

- Verzijski parser i rubrika, bez automatske migracije starih predaja i nacrta.
- R5 runtime i LAD/FBD, 100 ms za Labos; E-06 novi START i zaseban PLC10 profil.
- KTP700, SVG iz stvarnog rasporeda, radni listovi A/B, offline i školska predaja.
- Ne spajati dok se ne dokažu kompatibilnost i novi scenariji; ne objavljivati razvojni profil kao gotovu nastavnu verziju.

## R5.2 – izolirani parser i izvršavanje (razvojni prototip)

Novi verzijski parser je zaseban od aktivnog školskog parsera: R4 v1 usmjerava na zamrznuti ugovor, R5 v2 validira model, rubriku, jezik, vodove i vremenski ograničene događaje. R5 runtime koristi 100 ms i odvaja glavno napajanje, S0 i zaštitu. Analogni brojevi dostupni su za prikaz i trag, ali analogno programiranje još nije implementirano. Referentni digitalni programi PLC01–PLC05 su pripremljeni, a PLC02 dobiva R5 E-06 uvjet spremnosti za novi START. Stare R4 reference nisu promijenjene.

Aktivni Labos UI, dodjele i ocjenjivanje još ne koriste R5; adapter samostalnog PLC700-program formata, novi KTP700, PLC10 i offline/školska integracija ostaju sljedeće etape. Ne interpretirati razvojni format rubrike 2 kao dovršenu rubriku.

## R5.2b – referentni programi i rubrika 2 (još bez aktivacije u školi)

PLC10 dobiva B1 na I8, zaseban STOP bez brisanja CV ili alarma, 2 s potvrde kutije, uzlazne bridove B1/START/JOG, alarm pri gubitku kutije, ACK za zvuk i RESET za novu seriju. Ručni JOG blokiran je dok je alarm aktivan ili RESET pritisnut; ovo je eksplicitno novo pravilo R5. Učenik ne može biti prebačen na ovu rubriku bez dodjele v2. Izvršavanje i automatsko bodovanje šest referenci pokrivaju zasebni testovi za oba jezika. Ostaje ugraditi panel, stvarni radni list, predaje i izvanmrežne pakete.

## R5.3 – tehnički pregled na razvojnoj grani

Na lokalnoj izgradnji ove grane koristi `?plc=PLC01&r5Preview=1` (ili PLC02–PLC05/PLC10). Školske dodjele, TDE, stari pilot i snimke ne mogu ući kroz taj parametar. R5 ima izvorni SVG (76 priključnica), lokalni KTP700, odvojeno napajanje, S0 i F3, potenciometre i prikaz ulaza/izlaza, LAD/FBD uređivač, virtualni ciklus, snimke A/B, usporedbu i JSON. Nacrt se sprema ručno pod zasebnim lokalnim ključem, bez promjene R4 IndexedDB-a. Uvoz samostalnog PLC700-program ograničen je na dokazivo podržane digitalne mreže; odbija TP, analogne pseudokontakte, SET/RESET i ranije upisane Q kontakte. Ovo nije školska integracija niti potpuna migracija. Potrebna je nova CI i pregled u pregledniku prije aktivacije.

## R5.4 – školske dodjele, verzionirano bodovanje i predaja

Razvojna grana PR #25, bez spajanja ili objave. Šest novih ključeva `plc-r5/PLC01`–`PLC05` i `plc-r5/PLC10` koristi zasebne predloške R5 v2, rubriku `R5-PLCxx@2` i provjeravač `PLC-R5.1`. Zadržani su svi postojeći R4 ključevi i svih 515 prethodnih stavki registra. Ukupno je 521 stavka registra; pokrivenost kataloga raste s 380 na 386 vježbi/varijanti i sa 744 na 756 podržanih kombinacija (slobodan izbor jezika nije dodatna kombinacija).

- LAD, FBD i slobodan izbor jezika koriste postojeće školske ciljeve; identitet modela, rubrike, vježbe, jezika (ako je zadan), revizije i predloška određuje stvarna dodjela, ne URL ili uvezeni projekt.
- Zaseban R5 lokalni nacrt; zadržan postojeći IndexedDB red zahtjeva i ključevi školskih pokušaja R4. Idempotentni zahtjevi za spremanje i predaju; zaključana snimka ne ovisi o lokalnom nacrtu. Bez prepisivanja i pretvaranja R4 predaja.
- Prije konačnog zaključavanja R5 obvezno sprema oba pokusa A i B; Word ostaje moguć ili se označava za dopunu. Automatski provjeravač reproducira program, ožičenje i scenarije; tragovi A/B čuvaju se i prikazuju bez dodavanja bodova. Šest planova po 90 minuta.
- Nastavnik dobiva oznaku modela, rubrike, broj ciklusa A/B, prvi različiti ciklus i odvojenu kopiju spremljene snimke. Dopuna otvara novi pokušaj, ne mijenja zaključani.
- PHP prihvaća i postojeći opcionalni R4 radni list pakiranja iz PR #24 (prethodno ga školski validator odbijao). Nema SQL migracije: postojeće dodjele već nepromjenjivo spremaju verziju zadatka, rubriku i predložak.

Potvrđeno na commitu `d98cd833`: 81/81 PLC testova, 5/5 školskih testova (12 referentnih rješenja u dva jezika; 24 službene provjere s fiksnim jezikom i slobodnim izborom), 5/5 testova kataloga i pokrivenosti, TypeScript te Chromium R5/offline. CI: https://github.com/zljix/labosv2/actions/runs/47852398652 .

Dodatna obvezna provjera `plc-r5-api` pokreće isti stvarni PHP/MySQL integracijski test kao puni školski CI: tri R4 predaje, R4 radni list, deset R5 dodjela, odbijanje krivog modela/jezika i nevaljanih događaja, A/B, Word, ponovno slanje, zaključavanje, bodovi, ponovni pokušaj i nepromijenjene R4 revizije. Rezultat se mora potvrditi u CI, ne pretpostaviti.

Prije aktiviranja R5 kao zadane putanje ostaju usklađivanje svih učeničkih radnih listova i uputa s udžbenikom US 2, provjera nastavničkog/učeničkog rada u pregledniku na školskom paketu, konačna regresija svih putanja te odvojena odluka o prijenosu iz Labosv2 u Labos. Stvarna Siemensova integracija nije potvrđena.
