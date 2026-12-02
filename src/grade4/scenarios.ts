export type Value = string | number | boolean | null;
export type Inputs = Record<string, Value>;
export type Output = Record<string, any>;
export interface Frame {
  input: Inputs;
  output: Output;
}
export interface Control {
  key: string;
  label: string;
  initial: Value;
  choices?: string[];
  step?: number;
}
type Probe = [string, number, string, Value];
export interface Scenario {
  controls: Control[];
  samples: Inputs[];
  source: string;
  probes: Probe[];
}
const number = (key: string, label: string, initial: number, step = 1): Control => ({
  key,
  label,
  initial,
  step,
});
const text = (key: string, label: string, initial: string, choices: string[]): Control => ({
  key,
  label,
  initial,
  choices,
});
const flag = (key: string, label: string, initial: boolean): Control => ({ key, label, initial });
const define = (controls: Control[], samples: Inputs[], source: string, probes: Probe[]): Scenario => ({
  controls,
  samples,
  source,
  probes,
});
export function defaults(s: Scenario): Inputs {
  return Object.fromEntries(s.controls.map((c) => [c.key, c.initial]));
}
export function sequenceInputs(s: Scenario): Inputs[] {
  return s.samples.map((a, i) => ({ ...defaults(s), vrijeme: (i + 1) * 1000, ...a }));
}
const touch = define(
  [number('x', 'Dodir X · 0–319', 125), number('y', 'Dodir Y · 0–239', 100)],
  [
    { x: 125, y: 95 },
    { x: 8, y: 195 },
    { x: 70, y: 65 },
  ],
  `// ILI9341 ima 320 × 240 piksela. XPT2046 vraća mjesto dodira.
function korak(u, s) {
  const unutra = u.x >= 70 && u.x <= 250 && u.y >= 65 && u.y <= 165;
  if (unutra) s.relej = !s.relej;
  return { x: u.x, y: u.y, zona: unutra, relej: Boolean(s.relej) };
}`,
  [
    ['Dodir mijenja relej', 0, 'relej', true],
    ['Vanjski dodir čuva stanje', 1, 'relej', true],
    ['Rub zone prima dodir', 2, 'relej', false],
  ],
);
const series = define(
  [number('temperatura', 'Temperatura · °C', 24.5, 0.1)],
  [20, 21, 24, 23, 29, 25, 120, 23.5, 26, 22].map((temperatura) => ({ temperatura })),
  `// Broji sve uzorke, a maksimum ažuriraj samo valjanim očitanjem.
function korak(u, s) {
  const valjano = u.temperatura >= -40 && u.temperatura <= 85;
  if (valjano && (s.max === undefined || u.temperatura > s.max)) {
    s.max = u.temperatura; s.vrh = u.vrijeme;
  }
  s.odbijeni = (s.odbijeni || 0) + (valjano ? 0 : 1);
  return { temperatura: u.temperatura, valjano, maksimum: s.max,
    vrijemeMaksimuma: s.vrh, nevaljani: s.odbijeni };
}`,
  [
    ['Maksimum valjanih uzoraka', 9, 'maksimum', 29],
    ['Vrijeme maksimuma u ms', 9, 'vrijemeMaksimuma', 5000],
    ['Označeno nevaljano očitanje', 6, 'valjano', false],
  ],
);
export const temperatureLimits: Scenario = {
  ...series,
  samples: [20, 32, 60, 61, 82, 45, 120, 55, 26, 22].map(temperatura => ({temperatura})),
  probes: [
    ['Na gornjoj granici 60 °C uzorak se prihvaća', 2, 'valjano', true],
    ['Prvo očitanje iznad 60 °C se odbacuje', 3, 'valjano', false],
    ['Najveće prihvaćeno očitanje nakon izmjene', 9, 'maksimum', 60],
    ['Vrijeme tog maksimuma u ms', 9, 'vrijemeMaksimuma', 3000],
  ],
};
const voice = define(
  [{ key: 'govor', label: 'Prijepis naredbe', initial: 'uključi svjetlo' }],
  [{ govor: 'uključi svjetlo' }, { govor: 'otvori prozor' }, { govor: 'isključi svjetlo' }],
  `function korak(u, s) {
  const naredba = u.govor.trim().toLocaleLowerCase("hr").replace(/[.!?]+$/, "");
  let namjera = "nepoznata";
  if (naredba === "uključi svjetlo") { s.relej = true; namjera = "uključi"; }
  if (naredba === "isključi svjetlo") { s.relej = false; namjera = "isključi"; }
  return { prijepis: u.govor, namjera, relej: Boolean(s.relej),
    odgovor: namjera === "nepoznata" ? "Ponovi naredbu." : "Naredba izvršena." };
}`,
  [
    ['Naredba uključuje izlaz', 0, 'relej', true],
    ['Nepoznata uputa čuva stanje', 1, 'relej', true],
    ['Naredba isključuje izlaz', 2, 'relej', false],
  ],
);
export const voiceSynonyms: Scenario = {
  ...voice,
  samples: ['isključi svjetlo','Upali svjetlo!','otvori prozor','isključi svjetlo','UKLJUČI SVJETLO.'].map(govor=>({govor})),
  probes: [
    ['Početna naredba isključuje relej',0,'relej',false],
    ['Sinonim ima namjeru uključivanja',1,'namjera','uključi'],
    ['Sinonim uključuje rasvjetu',1,'relej',true],
    ['Nepoznat prijepis ostaje nepoznat',2,'namjera','nepoznata'],
    ['Nepoznata naredba čuva uključenu rasvjetu',2,'relej',true],
    ['Izvorna naredba za isključivanje i dalje radi',3,'relej',false],
    ['Izvorna naredba za uključivanje i dalje radi',4,'relej',true],
  ],
};
const net = define(
  [
    text('veza', 'Pristupna tehnologija', 'Wi-Fi', ['Wi-Fi', 'BLE', 'NB-IoT']),
    number('metri', 'Udaljenost · m', 20),
    flag('pristupnik', 'Pristupnik dostupan', true),
    flag('mreza', 'Mreža dostupna', true),
  ],
  [
    { veza: 'Wi-Fi', metri: 20 },
    { veza: 'BLE', metri: 8, pristupnik: false },
    { veza: 'NB-IoT', metri: 1000 },
  ],
  `// Nastavni profili dosega i energije. Vrijednosti vrijede za ovaj pokus.
function korak(u, s) {
  const profil = { "Wi-Fi": [80, 18], BLE: [15, 2], "NB-IoT": [2000, 9] }[u.veza];
  const most = u.veza !== "BLE" || u.pristupnik;
  const isporuka = u.mreza && u.metri <= profil[0] && most;
  return { veza: u.veza, isporuka, put: u.veza === "BLE" ? "čvor → pristupnik → HTTP" : "čvor → mreža → HTTP",
    energija_mJ: profil[1], domet_m: profil[0] };
}`,
  [
    ['Wi-Fi isporučuje na 20 m', 0, 'isporuka', true],
    ['BLE treba pristupnik', 1, 'isporuka', false],
    ['NB-IoT isporučuje na 1 km', 2, 'isporuka', true],
  ],
);
const rest = define(
  [
    text('uredaj', 'Čvor', 'P1', ['P1', 'P2']),
    number('temperatura', 'Temperatura · °C', 24.5, 0.1),
    number('vlaga', 'Vlažnost zraka · %', 55),
    flag('mreza', 'Mreža dostupna', true),
  ],
  [
    { temperatura: 21, vlaga: 50 },
    { temperatura: 24, vlaga: 120 },
    { uredaj: 'P2', temperatura: 26, vlaga: 61 },
  ],
  `function korak(u, s) {
  const uzorak = { id: u.uredaj + "-" + u.vrijeme, t_C: u.temperatura, RH_posto: u.vlaga };
  const valjano = u.vlaga >= 0 && u.vlaga <= 100 && u.temperatura >= -40 && u.temperatura <= 85;
  const status = !u.mreza ? 0 : valjano ? 201 : 400;
  if (status === 201) s.posljednji = uzorak;
  return { cvor: uzorak, HTTP: status, posluzitelj: s.posljednji || null, preglednik: s.posljednji || null };
}`,
  [
    ['Ispravno mjerenje prihvaćeno', 0, 'HTTP', 201],
    ['Nevaljana vlaga odbijena', 1, 'HTTP', 400],
    ['Klijent vidi uzorak drugog čvora', 2, 'preglednik.id', 'P2-3000'],
  ],
);
const soil = define(
  [
    number('adc', 'Senzor tla · ADC', 1200),
    number('suho', 'Suha referenca · ADC', 3000),
    number('mokro', 'Mokra referenca · ADC', 1000),
    flag('mreza', 'Veza s poslužiteljem', true),
  ],
  [{ adc: 1000 }, { adc: 2900, mreza: false }, { adc: 2500, mreza: true }],
  `function korak(u, s) {
  if (u.suho === u.mokro) throw Error("Odaberi različite referentne točke.");
  const vlaga = Math.round(Math.max(0, Math.min(100, 100*(u.suho-u.adc)/(u.suho-u.mokro))));
  if (u.mreza) s.zadnji = u.vrijeme;
  return { vlagaTla_posto: vlaga, lokalniAlarm: vlaga < 25,
    isporuka: u.mreza, zadnjePrimljeno_ms: s.zadnji ?? null };
}`,
  [
    ['Mokra referenca = 100 %', 0, 'vlagaTla_posto', 100],
    ['Lokalni alarm tijekom prekida', 1, 'lokalniAlarm', true],
    ['Po povratku veze novi podatak', 2, 'zadnjePrimljeno_ms', 3000],
  ],
);
const adc = define(
  [number('adc', 'Sirovi ADC · 12 bita', 2048)],
  [0, 2048, 4095, 4600].map((adc) => ({ adc })),
  `function korak(u, s) {
  const sirovo = Math.max(0, Math.min(4095, u.adc));
  const napon = 3.3 * sirovo / 4095;
  return { ulaz: u.adc, napon_V: Number(napon.toFixed(3)), PWM: Math.round(255*sirovo/4095) };
}`,
  [
    ['Izlaz za nulu', 0, 'PWM', 0],
    ['Sredina ima polovicu izlaza', 1, 'PWM', 128],
    ['Izlaz ostaje ograničen', 3, 'PWM', 255],
  ],
);
const timer = define(
  [flag('tipka', 'Tipkalo pritisnuto', true), number('filtar', 'Vrijeme uklanjanja titranja · ms', 30)],
  [
    { vrijeme: 0, tipka: false },
    { vrijeme: 100, tipka: true },
    { vrijeme: 106, tipka: false },
    { vrijeme: 110, tipka: true },
    { vrijeme: 300, tipka: false },
    { vrijeme: 450, tipka: true },
  ],
  `function korak(u, s) {
  const brid = u.tipka && !s.prije;
  const prihvat = brid && (s.zadnji === undefined || u.vrijeme - s.zadnji >= u.filtar);
  if (prihvat) {
    s.razmak = s.zadnji === undefined ? null : u.vrijeme-s.zadnji;
    s.zadnji = u.vrijeme; s.broj = (s.broj || 0) + 1;
  }
  s.prije = u.tipka;
  return { brid, prihvat, broj: s.broj || 0, razmak_ms: s.razmak ?? null };
}`,
  [
    ['Prvi brid prihvaćen', 1, 'broj', 1],
    ['Titranje isključeno', 3, 'broj', 1],
    ['Razmak prihvaćenih bridova', 5, 'razmak_ms', 350],
  ],
);
const access = define(
  [
    text('oznaka', 'Oznaka', 'A', ['A', 'B', '?', 'bez očitanja']),
    number('vrijedi', 'Oznaka vrijedi do · ms', 4000),
    number('trajanje', 'Otključavanje · ms', 800),
  ],
  [
    { vrijeme: 100, oznaka: 'A' },
    { vrijeme: 1100, oznaka: 'bez očitanja' },
    { vrijeme: 1200, oznaka: '?' },
    { vrijeme: 5100, oznaka: 'A' },
  ],
  `function korak(u, s) {
  let odluka = "bez očitanja";
  if (u.oznaka !== "bez očitanja") {
    odluka = u.oznaka !== "A" ? "odbijeno" : u.vrijeme > u.vrijedi ? "isteklo" : "dopušteno";
    if (odluka === "dopušteno") s.do = u.vrijeme + u.trajanje;
  }
  const otvoreno = u.vrijeme < (s.do || 0);
  return { odluka, otvoreno, servo_stupnjevi: otvoreno ? 90 : 0 };
}`,
  [
    ['Dopuštena oznaka otvara', 0, 'otvoreno', true],
    ['Automatsko zaključavanje', 1, 'otvoreno', false],
    ['Istekla dozvola', 3, 'odluka', 'isteklo'],
  ],
);
const policy = define(
  [
    text('uloga', 'Ogledna uloga', 'čitatelj', ['anoniman', 'čitatelj', 'upravitelj']),
    text('radnja', 'Zahtjev', 'očitaj', ['očitaj', 'uključi', 'isključi']),
    flag('povjerenje', 'Model potvrđuje certifikat', true),
  ],
  [
    { uloga: 'čitatelj', radnja: 'očitaj' },
    { uloga: 'čitatelj', radnja: 'uključi' },
    { uloga: 'upravitelj', radnja: 'uključi', povjerenje: false },
    { uloga: 'anoniman', radnja: 'očitaj' },
    { uloga: 'upravitelj', radnja: 'uključi' },
  ],
  `function korak(u, s) {
  const dozvola = u.povjerenje && (u.uloga === "upravitelj" ||
    u.uloga === "čitatelj" && u.radnja === "očitaj");
  if (dozvola && u.radnja !== "očitaj") s.relej = u.radnja === "uključi";
  return { odluka: dozvola ? "dopušteno" : "odbijeno", relej: Boolean(s.relej) };
}`,
  [
    ['Čitanje dopušteno', 0, 'odluka', 'dopušteno'],
    ['Naredba čitatelja odbijena', 1, 'odluka', 'odbijeno'],
    ['Nepouzdana veza odbijena', 2, 'odluka', 'odbijeno'],
    ['Bez identiteta odbijeno', 3, 'odluka', 'odbijeno'],
    ['Upravitelj može upravljati', 4, 'relej', true],
  ],
);
const light = define(
  [
    text('prostor', 'Prostor', 'učionica', ['učionica', 'skladište']),
    number('lux', 'Osvijetljenost · lx', 195),
    flag('prisutan', 'Prisutan korisnik', true),
    text('nacin', 'Način', 'AUTO', ['AUTO', 'UKLJ', 'ISKLJ']),
    number('prag', 'Prag · lx', 200),
    number('histereza', 'Histereza · lx', 0),
  ],
  [
    { lux: 240 },
    { lux: 180 },
    { lux: 199 },
    { lux: 201 },
    { lux: 198 },
    { lux: 202 },
    { lux: 225 },
    { lux: 100, prisutan: false },
    { lux: 300, nacin: 'UKLJ' },
  ],
  `function korak(u, s) {
  const prije = Boolean(s.relej);
  const prag = prije ? u.prag + u.histereza : u.prag - u.histereza;
  s.relej = u.nacin === "UKLJ" || u.nacin === "AUTO" && u.prisutan && u.lux < prag;
  if (s.relej !== prije) { s.promjene = (s.promjene || 0) + 1; s.odaziv = u.vrijeme; }
  return { prostor: u.prostor, relej: s.relej, promjene: s.promjene || 0, posljednjaPromjena_ms: s.odaziv ?? null };
}`,
  [
    ['Tamna prostorija s prisutnošću', 1, 'relej', true],
    ['Odlazak gasi izlaz', 7, 'relej', false],
    ['Ručna naredba djeluje', 8, 'relej', true],
  ],
);
export const scenarios: Record<string, Scenario> = {
  Z1: touch,
  Z2: series,
  Z3: voice,
  Z4: net,
  Z5: rest,
  Z6: soil,
  U1: adc,
  U2: timer,
  U3: access,
  U4: policy,
  U5: policy,
  U6: {
    ...policy,
    source: policy.source.replace(
      'u.povjerenje &&',
      '/* Usporedi s uvjetom povjerenja u certifikat. */ true &&',
    ),
  },
  U7: light,
  U8: light,
  U9: light,
};
export const scenarioWorker = `self.onmessage=({data})=>{
  try {
    const korak = new Function('"use strict";\\n'+data.source+'\\nreturn korak;')();
    const stanje={}; const frames=[];
    for (const input of data.inputs) {
      const output=korak(structuredClone(input),stanje);
      if(!output || typeof output!=='object' || Array.isArray(output)) throw Error('Korak mora vratiti objekt izlaza.');
      const clean=JSON.stringify(output);
      if(clean.length>10000) throw Error('Prevelik izlaz za jedan korak.');
      frames.push({input,output:JSON.parse(clean)});
    }
    self.postMessage({result:frames});
  } catch(e){ self.postMessage({error:String(e.message||e)}); }
};`;
export function evaluateProbes(s: Scenario, frames: Frame[]) {
  return s.probes.map(([label, i, field, expected]) => {
    const actual = field.split('.').reduce<any>((value, k) => value?.[k], frames[i]?.output);
    return {
      label,
      pass: actual === expected,
      actual: JSON.stringify(actual) ?? '—',
      expected: JSON.stringify(expected),
    };
  });
}
