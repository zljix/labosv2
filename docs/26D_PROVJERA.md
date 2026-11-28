# Labosv2 0.16.0-beta.5 · razvojna provjera

Polazište je izdanje 0.16.0-beta.4, revizija `8eddcefd47f968b1436dba7bc599198c7ed6588f`. Ovaj je kandidat namijenjen nastavničkom pregledu i pokusu u učionici.

## Bodovanje koje je provjereno

| Vježba | Što provjeriti | Rezultat razvojnog pokusa |
| --- | --- | --- |
| URS LV01 | Šest spremljenih rješenja prevesti za Nano i usporediti kriterij po kriterij u probnom i službenom provjeravaču. | Zbrojevi 0, 5, 7, 8, 9 i 10 daju ocjene 1, 2, 3, 4, 5 i 5. Posljednji bod traži da imenovana konstanta upravlja brojem bljeskova u izvedenoj petlji. |
| URS LV02 i LV07 | Spremiti P1, promijeniti polje imena pa provjeriti sačuvani prikaz. | Za Željka na OLED-u vrijedi Zeljka, a za TŽ na TFT-u TZ. Naknadni unos XY sačuva izvorni rezultat P1 u novoj rubrici. |
| URS LV05 | Prekinuti prijenos DS18B20 pa ga obnoviti uz isti zadani ulaz. | U odgovarajućem stupcu pojavljuje se ERR pa se vraća 25 °C. Ostalih sedam polja ostaje valjano. |
| URS LV14 | Pokrenuti pogon, aktivirati i otpustiti STOP, vratiti potenciometar na nulu, zatim ga povisiti. | PWM ostaje nula. Nakon reseta, prolaska kroz nulu i povećanja ulaza pogon ponovno radi. |
| IoT i US V4.2 | Ispitati funkciju u odvojenoj učeničkoj biblioteci na oba praga i između njih s oba prethodna stanja. | Provjere u MicroPythonu i C++ prepoznaju ispravnu funkciju i otkrivaju pogrešku u biblioteci i kada glavni program prikazuje ispravan izlaz. |
| IoT i US V4.3 | Početni A i izmijenjeni B izvesti s istom spremljenom bibliotekom. U B ispitati 25, 29, 27 i 26 °C. | Raspoznaju se zatvaranje, otvaranje, zadržavanje i povratak u zatvoreno stanje. Stari niz ulaza zadržava rezultat u prethodnoj rubrici. |

U pokusu nadogradnje nastavnik je dodijelio LV01 u beta 4. Jedan je učenik zaključao rad s djelomičnim programom, a drugi je ostavio otvoren pokušaj. Nakon prelaska na beta 5 ostali su dostupni isti zaključani rad, rezultat 6/10 s ocjenom 2 i otvoreni pokušaj s istom revizijom. U novoj dodjeli isti programski sadržaj dobio je 8/10 i ocjenu 4. Pokus upotrebljava dva školska paketa i svježu probnu bazu MySQL 8.4.

## Učenički i nastavnički prikaz

| Prolaz | Opažanje |
| --- | --- |
| IoT P0 na 1366 × 768 | Nakon otvaranja svih kriterija na zaslonu je ostalo 272 px visine za uputu. Gumb za povratak postavio je fokus na pripadni korak. |
| IoT P0 na 390 × 844 | Nakon pokretanja i spremanja u Izlazu vrh gumba bio je na y = 451 px, a potvrda na y = 499 px. Nakon ponovnog učitavanja početni pokus ostao je spremljen. |
| IoT P0 na 360 × 800 | Nakon spremanja vrh gumba bio je na y = 478 px, a potvrda na y = 526 px. |
| LV05 na 360 i 390 px | Desni rub birača kvara bio je na x = 335 i x = 365 px. Bilo je moguće odabrati CRC, prekinut prijenos i ponovno uredno stanje. U tablici su zasebno istaknuti vodovi LM35 do A0 i A4 do SDA_H. |
| Školski ulaz na 390 × 844 | S jednom dodjelom i pregledanim oglednim računom gumb za nastavak počinje na y = 545 px. Promjena lozinke otvara se pri obveznoj promjeni. |
| Nastavnički pregled | U pregledu s 30 oglednih učenika fokus se prenosi na naslov snimke i zatvaranjem se vraća na istog učenika. Na 390 px naslov detalja vidi se odmah. Javni registar obuhvaća 138 vježbi i varijanti u 388 izvedbi. |

Mjere zaslona dobivene su u Chromiumu. Spremanje i otvaranje svih 388 školskih izvedbi, predaja i preuzimanje Worda, dopuna te nastavnički pregled ispitani su i na lokalnom PHP/MySQL poslužitelju s probnim računima.

## Nastavni materijali i odluke prije izdanja

U 17 URS laboratorijskih vježbi uz svaki od tri ishoda naveden je dokaz koji nastavnik može pregledati. Za 31 temu IoT-a i US-a prikazuje se dokaz iz izvornog lista odgovarajuće jezične izvedbe. U Wordovima LV01, LV05 i LV14 početni program i mjesta za lijepljenje rješenja imaju 10 pt. Sva tri lista zadržavaju tri podzadatka, četiri pitanja i predaju cjelovitih programa u Wordu. Na vođenim pokusima učenik zasebno upisuje predviđanje i opažanje te može otvoriti očekivani rezultat za usporedbu.

Prije širenja djelomičnog bodovanja nastavnik pregledava referentne programe i raspodjelu bodova za LV01. Za ostalih 16 URS vježbi slijedi razrada i izvođenje djelomičnih rješenja. Za LV14 treba odrediti pripada li ispravan STOP pojedinim ishodima ili je uvjet za prolaz cijele vježbe. Za novu ocjensku inačicu funkcionalnih dodirnih primjera treba utvrditi samostalnu izmjenu koja se ocjenjuje.

U razrednom pokusu 3–5 učenika radi IoT V1.4 u MicroPythonu, US V3.1 u Arduinu i URS LV01 na Nanu. Zabilježi vrijeme do prvog pokretanja i spremanja, potrebnu pomoć te može li učenik objasniti svoj rezultat. Na projektoru provjeri čitljivost iz zadnje klupe, a na fizičkom iPhoneu i Androidu oba položaja uređaja, zaslonsku tipkovnicu i prevođenje izmijenjenog programa za Nano.
