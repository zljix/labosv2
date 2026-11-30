import type { PilotId } from './pilot';
import type { Language } from './program';

export const siemensHelp =
  'https://cache.industry.siemens.com/dl/files/807/109974807/att_1299328/v4/Help_en-US_en-US.pdf';

export function simulatorSetup(language: Language) {
  const file = language === 'LAD' ? '.lld' : '.lsc';
  return (
    'U LOGO!Soft Comfortu 8.4 otvori novi ' +
    language +
    ' dijagram. U Tools → Select Hardware odaberi LOGO! 8.4 za svoju postaju. Spremi program kao ' +
    file +
    '. U Tools → Simulation Parameters postavi ulaze, zatim pokreni Tools → Simulation.'
  );
}

const counter =
  'Na bloku Up/Down counter postavi Start Value = 0, On = 3, Off = 2 i Dir = 0 za brojanje prema gore. Za novi pokus isključi zadržavanje vrijednosti nakon ponovnog pokretanja.';

interface Recipe {
  inputs: string;
  LAD: string[];
  FBD: string[];
  check: string;
}

export const softComfort: Record<PilotId, Recipe> = {
  PLC02: {
    inputs:
      'I1 je START i u mirovanju je 0. I2 je STOP s mirnim kontaktom i u mirovanju je 1. U simulaciji odaberi Momentary pushbutton (make) za I1 i (break) za I2. Za istodobno držanje dviju tipki mišem odaberi Switch i ručno zadaj ta ista početna stanja.',
    LAD: [
      'Postavi radni kontakt I2 u seriju s paralelnom granom. U gornju granu stavi radni kontakt I1, u donju radni kontakt Q1. Obje grane spoji na istu zavojnicu Q1.',
      'Pri otpuštenom fizičkom STOP-u I2 već ima vrijednost 1. Zato radni kontakt I2 u programu propušta signal. Pritiskom STOP-a I2 pada na 0 i prekida obje grane.',
    ],
    FBD: [
      'Spoji I1 i I2 na AND. Izlaz AND spoji na S bloka Latching relay (RS). I2 preko NOT spoji na R istog bloka. Izlaz RS spoji na Q1. Zadržavanje nakon ponovnog pokretanja postavi na isključeno.',
      'START postavlja memoriju dok je I2 = 1. Pritiskom STOP-a I2 pada na 0, NOT postavlja R i relej otpušta.',
    ],
    check:
      'Ponovi oba redoslijeda otpuštanja tipki sa stranice PLC02. U Soft Comfortu zapiši I1, I2 i Q1. Za pokus s prekinutim povratom fizičko stanje H1 očitava se na P01.',
  },
  PLC04: {
    inputs: 'I1 predstavlja S1. Za mjerenje odaberi Switch i započni s I1 = 0.',
    LAD: [
      'Izradi dvije mreže. U prvoj kontakt I1 pokreće On-delay zadan na 3,00 s, a njegov izlaz upravlja Q1. U drugoj zaseban kontakt I1 pokreće Off-delay zadan na 2,00 s, a njegov izlaz upravlja Q2. Reset odgode isključenja drži na 0.',
    ],
    FBD: [
      'Dovedi I1 na ulaze Trg dvaju zasebnih blokova. On-delay postavi na 3,00 s i spoji na Q1. Off-delay postavi na 2,00 s i spoji na Q2. Ulaz R bloka Off-delay drži na 0.',
    ],
    check:
      'Za Q1 računaj vrijeme od prijelaza I1 na 1, za Q2 od prijelaza na 0. Usporedi pragove 3,00 s i 2,00 s s prikazom vremena bloka. U zapisnik upiši koliko si precizno mogao očitati promjenu.',
  },
  PLC05: {
    inputs:
      'I1 je impuls tipkala S1. I2 je reset na tipkalu S2. Oba počinju na 0. U načinu Switch možeš zadržati I1 tijekom pritiska i otpuštanja reseta.',
    LAD: [
      'Dovedi radni kontakt I1 na brojački ulaz Cnt, a zaseban radni kontakt I2 na ulaz R istog brojila. Njegov izlaz Q vodi na zavojnicu Q1.',
      counter,
    ],
    FBD: ['Spoji I1 izravno na Cnt i I2 na R bloka Up/Down counter. Izlaz bloka poveži s Q1.', counter],
    check:
      'Prati trenutačnu vrijednost Cnt i Q1. Nakon reseta zadrži I1 na 1 pa otpusti I2. Sljedeće povećanje očekuj tek nakon novog prijelaza I1 s 0 na 1.',
  },
  PLC10: {
    inputs:
      'I1 je START, I2 mirni kontakt STOP-a, I3 senzor predmeta B1, I4 odabir AUTO, I5 prisutnost kutije i I6 ručni pomak. F1 i F2 odaberi kao funkcijske tipke TDE-a. Započni s I2 = 1, a ostalim ulazima i tipkama na 0.',
    LAD: [
      'Otvori ogledni LAD dijagram. Mreže R1–R4 daju dozvolu M1 nakon 2 s prisutnosti kutije i impulse uzlaznog brida za START (M2), ručni pomak (M3) i predmet (M9). Za svaki brid u skupini ostalih funkcija odaberi AND with edge evaluation s jednim korištenim ulazom.',
      'U R5 na Cnt dovedi uvjet „transport je radio i stigao je novi predmet”, a F2 na R. U R6 prekid nastaje ako je transport radio pa nestane I5 ili I2. R7 pamti prekid u M7 do F2. R8 pamti zahtjev zujalice u M11 do F1 ili F2.',
      'U R9 zadrži automatski rad (M4) uz AUTO, I2, kutiju, isteklu odgodu, nedovršenu seriju, odsutnost prekida i otpušten F2. Za početak treba novi brid START-a. R10 daje jedan ručni pomak uz ručni način, I2 i brid I6. U R11 vodi jedan od ta dva naloga preko dozvole I2 na Q1.',
    ],
    FBD: [
      'Za I5 upotrijebi On-delay od 2,00 s. Za I1, I6 i I3 napravi po jedan AND with edge evaluation s jednim korištenim ulazom. Svaki blok daje impuls pri prijelazu svojeg ulaza s 0 na 1.',
      'Na Cnt brojila spoji AND prethodnog stanja automatskog transporta M4 i brida I3. F2 spoji na R. Prekid formiraj kao M4 AND (NOT I5 OR NOT I2). Njime postavi dva resetno dominantna RS bloka. Prekid M7 poništava F2, a zvučni zahtjev M11 poništava F1 OR F2.',
      'Dopuštenje za automatski rad čine I4, I2, I5 i istek odgode, dok su završetak serije, prekid i F2 na 0. Brid I1 uz dopuštenje postavlja memoriju transporta. Gubitak dopuštenja je resetira. Za ručni nalog spoji NOT I4, I2 i brid I6 na AND. Na Q1 dovedi I2 AND (automatski OR ručni nalog).',
    ],
    check:
      'U novom RUN-u provjeri Q4 prije prve naredbe. Nakon gubitka kutije F1 utišava zujalicu, a Q3 ostaje uključen i nakon otpuštanja F1. Nakon F2 i povratka dozvola provjeri da transport čeka novi START.',
  },
};

export const packingTransfer = [
  counter + ' Izlaz brojila vodi na Q2 (serija dovršena), stanje prekida na Q3 i zahtjev zujalice na Q4.',
  'M11 je memorija zvučnog zahtjeva. U starijem oglednom programu taj je bit bio M8. Pri prijenosu tog programa zamijeni zavojnicu i oba čitanja programskog M8 slobodnim markerom. LOGO! postavlja M8 u prvom ciklusu. Oznaka M8 na fizičkoj ploči označuje priključnicu povrata 0 V.',
  'LOGO! pri čitanju markera daje njegovu vrijednost iz prethodnog ciklusa. M4 na ulazu brojila i dojave prekida zato predstavlja prethodno stanje transporta. Za međurezultat koji treba odmah postavi izravnu vezu s izlaza bloka. Uspoređuj promjene ulaza, izlaza i proteklo vrijeme. Labos ima virtualni korak od 100 ms.',
  'U četiri bloka Message texts za TDE postavi poruke Spremno, Transport, Serija završena i Prekid. Uvjeti prikaza su redom mirovanje bez dovršetka i prekida, automatski rad, dovršena serija i zapamćeni prekid. U poruku umetni trenutačnu vrijednost Cnt brojačkog bloka.',
];
