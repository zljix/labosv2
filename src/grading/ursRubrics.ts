import type { LabId } from '../lessons/ursLab';

type Level = readonly [string, string, string];
type Rubric = readonly [Level, Level, readonly [...Level, string]];
export const ursRubrics = {
  LV02: [
    [
      'OLED prikazuje ime spremljeno uz P1.',
      'OLED prikazuje oznaku 4.f.',
      'Ime je u prvom retku, a 4.f u sljedećem.'
    ],
    [
      'U parnoj sekundi pojavljuje se zvjezdica u gornjem desnom kutu.',
      'U sljedećoj neparnoj sekundi prikazana zvjezdica nestaje.',
      'Zvjezdica se ponovno pojavi i nestane u idućem paru sekundi.'
    ],
    [
      'Okvir pri dnu širok je najmanje 40 piksela i zadržava širinu.',
      'Ispuna raste između tri očitanja vremena.',
      'Rana ispuna odgovara proteklim sekundama na ljestvici 0–59.',
      'Na kasnijem očitanju ispuna i dalje odgovara proteklom dijelu minute.'
    ]
  ],
  LV03: [
    [
      'Kad je LM35 hladniji, ispisuje se točna negativna razlika temperatura.',
      'Kad je LM35 topliji, ispisuje se točna pozitivna razlika.',
      'Pri prekidu DS18B20 ispisuje se GRESKA, a nakon povratka ponovno broj.'
    ],
    [
      'Minimum i maksimum LM35 prate stvarna očitanja.',
      'Minimum DS18B20 počinje valjanim mjerenjem i zadržava se tijekom prekida.',
      'Maksimum DS18B20 prati valjane uzorke i nakon ponovnog spajanja.'
    ],
    [
      'Sažetak slijedi nakon svakih deset očitanja UZ.',
      'Prosjek LM35 odgovara očitanjima u seriji.',
      'Prosjek DS18B20 uključuje samo valjana očitanja.',
      'Oba broja valjanih uzoraka odgovaraju svojem senzoru i seriji.'
    ]
  ],
  LV04: [
    [
      'Za valjani par točno se računa T11 − T22.',
      'Za valjani par točno se računa RH11 − RH22.',
      'Pogreška bilo kojeg senzora daje GRESKA, a povratak obaju daje brojčani rezultat.'
    ],
    [
      'Brojač DHT11 poraste pri pogrešci DHT11.',
      'Brojač DHT22 poraste pri pogrešci DHT22.',
      'Svaki brojač miruje pri tuđoj pogrešci i pri valjanim mjerenjima.'
    ],
    [
      'Za deset ciklusa točni su prosjek i broj valjanih temperatura DHT11.',
      'Za istu seriju točni su prosjek i broj valjanih temperatura DHT22.',
      'Za istu seriju točni su prosjek i broj valjanih vlažnosti DHT11.',
      'Za istu seriju točni su prosjek i broj valjanih vlažnosti DHT22.'
    ]
  ],
  LV05: [
    [
      'Broj valjanih temperatura prati dostupnost pet senzora.',
      'Minimum i maksimum odgovaraju valjanim temperaturama.',
      'Raspon je razlika najveće i najmanje valjane temperature.'
    ],
    [
      'Nakon deset ciklusa točni su prosjeci i brojevi uzoraka LM35 i DS18B20.',
      'Točni su temperaturni prosjeci i brojevi uzoraka DHT11, DHT22 i AHT10.',
      'Točni su prosjeci i brojevi valjanih uzoraka za sve tri vlažnosti.'
    ],
    [
      'Iz deset ciklusa točno je odstupanje prosjeka LM35 od zajedničkog prosjeka.',
      'Odstupanje DS18B20 računa se iz valjanih uzoraka.',
      'Točna su odstupanja obaju DHT senzora.',
      'Točno je odstupanje AHT10 od zajedničkog prosjeka dostupnih temperaturnih prosjeka.'
    ]
  ],
  LV06: [
    [
      'Na početku hoda impuls odgovara kutu 30°.',
      'Na kraju hoda impuls odgovara kutu 150°.',
      'Na sredini hoda impuls odgovara kutu 90°.'
    ],
    [
      'Prvi izmjereni impuls postavlja početni položaj.',
      'Nakon pomaka do sredine servo zadržava položaj pri promjeni od 1°.',
      'Sljedeća promjena veća od 2° pomiče servo.'
    ],
    [
      'Servo se pomiče prema višem zadanom kutu.',
      'Nakon promjene ulaza okreće smjer kretanja.',
      'Prema višem kutu impulsi se mijenjaju postupno, brzinom oko 1° u 20 ms.',
      'I pri povratku impulsi se mijenjaju postupno istom brzinom.'
    ]
  ],
  LV07: [
    [
      'Na TFT-u su inicijali spremljeni uz P1.',
      'Poruke UKLJUCEN i ISKLJUCEN odgovaraju stvarnom releju.',
      'Pokaznik ima dvije različite nove boje za uključeno i isključeno stanje.'
    ],
    [
      'Brojač na TFT-u kreće od 0 i pokazuje 1 pri prvom uključenju.',
      'Držanje i otpuštanje tipke zadržavaju relej i broj 1.',
      'Drugi pritisak isključuje relej i prikazuje broj 2.'
    ],
    [
      'Pritisak uključuje relej i relej ostaje uključen prije isteka pet sekundi.',
      'Nakon pet sekundi relej se automatski isključi.',
      'Poruka i boja TFT-a prate uključivanje i automatsko isključenje.',
      'Brojač na TFT-u pokazuje 0, 1 i 2 pri tim promjenama.'
    ]
  ],
  LV08: [
    [
      'Ispod 20 % pojavljuje se NISKA RAZINA.',
      'U sredini raspona pojavljuje se NORMALNO.',
      'Iznad 80 % pojavljuje se VISOKA RAZINA.'
    ],
    [
      'Prvo mjerenje daje odstupanje 0 hPa.',
      'Povećanje tlaka daje točan pozitivan pomak u hPa.',
      'Pri spuštanju tlaka odstupanje se i dalje računa od prvog mjerenja.'
    ],
    [
      'Na OLED-u pojavljuje se stranica s razinom.',
      'Stranica ekstrema prikazuje točan najmanji tlak.',
      'Stranica ekstrema prikazuje točan najveći tlak.',
      'Stranica mjerenja i stranica ekstrema izmjenjuju se i vraćaju bez promjene ulaza.'
    ]
  ],
  LV09: [
    [
      'Pri padu ispod 200 ADC relej se uključi, a iznad tog praga prethodno miruje.',
      'U sredini pojasa relej zadržava uključeno stanje.',
      'Iznad 650 ADC relej se nakon mraka isključi.'
    ],
    [
      'U retku P2 vidi se pet uzastopnih ADC očitanja, uključujući prijelaz osvjetljenja.',
      'Ispisani prosjek odgovara petorci očitanja.',
      'Relej preklapa kada prosjek prijeđe prag pri zatamnjenju i pri povratku svjetla.'
    ],
    [
      'Nakon dvije sekunde trajnog mraka relej se uključi.',
      'Kratko zatamnjenje završava bez uključivanja.',
      'Nakon prekida svjetlom novi mrak dobiva pune dvije sekunde čekanja.',
      'Nakon završenog uključivanja povratak svjetla isključi relej.'
    ]
  ],
  LV10: [
    [
      'Potvrđena ON naredba uključi relej uz ispis stanja.',
      'Ponavljanje i nepoznata tipka zadržavaju uključeno stanje.',
      'Potvrđena OFF naredba isključi relej uz ispis stanja.'
    ],
    [
      'Prvo stvarno uključenje podigne brojač na 1.',
      'Ponovljena ON i nepoznata tipka zadrže relej i broj promjena.',
      'Nakon OFF relej je isključen, a brojač pokazuje 2.'
    ],
    [
      'Prva valjana ON naređuje uključivanje releja.',
      'Bez nove naredbe relej radi tijekom prve tri sekunde.',
      'Druga ON produljuje rad preko roka koji bi vrijedio za prvu ON.',
      'Relej se isključi pet sekundi nakon posljednje ON.'
    ]
  ],
  LV11: [
    [
      'Pri padu razine pumpa se uključi na 25 %, nakon mirovanja na 26 %.',
      'Pumpa ostaje uključena u pojasu sve do 74 %.',
      'Na 75 % pumpa se isključi i ostane ugašena pri povratku na 74 %.'
    ],
    [
      'Prvo stvarno uključenje prati broj 1.',
      'Dok je pumpa uključena i pri isključenju brojač zadržava 1.',
      'Drugo stvarno uključenje povećava brojač na 2.'
    ],
    [
      'Pri niskoj razini pumpa radi prije isteka roka.',
      'Nakon pet sekundi neprekinutog rada pumpa se ugasi.',
      'Nakon isteka u konzoli se prikazuje KVAR.',
      'Pumpa ostaje ugašena i na novi zahtjev nakon kvara.'
    ]
  ],
  LV12: [
    [
      'Start uključuje relej, a rad traje i neposredno prije isteka pet sekundi.',
      'Po isteku pet sekundi relej se ugasi i pokaznik prikaže 0000.',
      'Pri prijelazima se RAD i GOTOVO ispišu po jednom.'
    ],
    [
      'Start pokrene odbrojavanje i relej ostaje uključen do drugog pritiska.',
      'Pritisak usred rada ugasi relej i on ostaje ugašen nakon otpuštanja.',
      'Prekid vrati prikaz 0000, a novi pritisak pokreće novi ciklus.'
    ],
    [
      'Start pokrene odbrojavanje, a sljedeći pritisak ugasi relej tijekom pauze.',
      'Broj preostalih sekundi tijekom pauze ostaje isti i veći od nule.',
      'Nastavak uključi relej i kreće od sačuvanog vremena.',
      'Nakon preostalog vremena relej se ugasi i pokaznik prikaže 0000.'
    ]
  ],
  LV13: [
    [
      'Hladniji uzorak uključi grijanje tek nakon prelaska donjeg praga.',
      'Pri porastu unutar pojasa grijanje zadrži uključeno stanje.',
      'Iznad gornjeg praga grijanje se isključi i pri novom zahlađenju vrati.'
    ],
    [
      'Ispis P2 uz novo očitanje daje njegovo vrijeme u milisekundama.',
      'Prvo uključivanje grijanja prati broj 1 koji ostaje kroz pojas i isključenje.',
      'Kod drugog stvarnog uključivanja broj naraste na 2.'
    ],
    [
      'Valjana niska temperatura prije pogreške uključi grijanje.',
      'Prekid veze s aktivnim senzorom isključi grijanje.',
      'Pri prekidu senzora pojavljuje se poruka ZAKLJUCANO.',
      'Nakon povratka valjane niske temperature grijanje ostaje zaključano.'
    ]
  ],
  LV14: [
    [
      'Ispod 200 ADC izlaz je ugašen, a na višem zahtjevu daje PWM.',
      'Na početku aktivnog raspona PWM je oko 80, a na vrhu 200.',
      'U sredini aktivnog raspona PWM prati linearno preslikavanje.'
    ],
    [
      'Od nule PWM postupno poraste i nakon 300 ms ostaje unutar dopuštene rampe.',
      'Daljnji porast prati ograničenje od 5 jedinica svakih 50 ms.',
      'STOP prekida aktivni PWM i nakon otpuštanja izlaz ostaje ugašen.'
    ],
    [
      'Pogon ulazi u radni dio i nakon dvije sekunde prelazi u mirovanje.',
      'Nakon sekunde mirovanja rad se ponovi i ponovno završi mirovanjem.',
      'STOP u radu gasi aktivni izlaz, koji ostaje ugašen i nakon otpuštanja.',
      'STOP u mirovanju spriječi novo uključivanje i nakon otpuštanja.'
    ]
  ],
  LV15: [
    [
      'Start pokrene valjani slijed polukoraka.',
      'Završeni pomak ima točno 256 polukoraka.',
      'Nakon pomaka sva četiri izlaza su ugašena.'
    ],
    [
      'Prvi pritisak dovrši pomak u jednom smjeru.',
      'Drugi dovršeni pomak ima isti broj polukoraka.',
      'Obrnuti slijed vraća model u početni položaj bez pogreške pobude.'
    ],
    [
      'Novi pritisak tijekom pomaka zaustavlja brojanje prije kraja.',
      'Nakon prekida sva su četiri izlaza ugašena.',
      'Ispis P3 odgovara stvarno poslanim polukoracima do prekida.',
      'Sljedeći pritisak pokreće i dovršava novi puni pomak.'
    ]
  ],
  LV15B: [
    [
      'Start pokreće prihvaćene STEP impulse.',
      'Broj impulsa odgovara četvrtini okretaja pri zadanoj rezoluciji.',
      'Nakon pomaka pogon se isključi bez odbačenih impulsa.'
    ],
    [
      'Prvi pritisak dovrši pomak s prihvaćenim impulsima.',
      'Povratni pomak ima isti broj impulsa.',
      'Suprotni smjer vraća model na početni položaj bez odbačenih impulsa.'
    ],
    [
      'Novi pritisak zaustavlja slanje impulsa prije kraja.',
      'Nakon prekida pogon se isključi bez odbačenih impulsa.',
      'Ispis P3 odgovara prihvaćenim impulsima do prekida.',
      'Nakon novog pritiska pogon dovrši cijeli zadani pomak.'
    ]
  ],
  LV16: [
    [
      'Uz oba dopuštenja i ugašen motor Ready je 1.',
      'U sve tri kombinacije kojima nedostaje dopuštenje Ready je 0.',
      'Nakon valjanog Start motor radi i Ready je 0.'
    ],
    [
      'Motor se uključi tek po isteku dvije sekunde od novog Start.',
      'Prekid StopOK tijekom čekanja poništi zahtjev i vrijeme.',
      'Prekid ProtectionOK ugasi motor i povrat dopuštenja sam ga ne pokreće.'
    ],
    [
      'Prekid zaštite zaustavi motor i postavi FaultLatched.',
      'Reset uz pritisnut Start ili bez dopuštenja zadržava kvar.',
      'Valjani Reset briše kvar dok motor ostaje ugašen.',
      'Nakon valjanog reseta novi Start ponovno pokrene motor.'
    ]
  ]
} as const satisfies Record<Exclude<LabId, 'LV01'>, Rubric>;
export type PartialLab = keyof typeof ursRubrics;
export function partialLab(key: string): PartialLab | undefined {
  const [track, id, extra] = key.split('/');
  return track === 'urs-lv' && extra === undefined && Object.hasOwn(ursRubrics, id)
    ? (id as PartialLab)
    : undefined;
}
export function rubricVersion(id: PartialLab) {
  return id === 'LV02' || id === 'LV07' ? 3 : 2;
}
