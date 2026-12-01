import{n as e,t}from"./jsx-runtime-DHXBON9B.js";import{K as n,U as r,W as i,_t as a,gt as o,ht as s,it as c,kt as l,mt as u,nt as d,ot as f,pt as p,yt as m}from"./index-vn8a1PDZ.js";import{t as ee}from"./experimentSchool-C43oWt6S.js";var h=e();function g(e){if(!Array.isArray(e)||e.length>12)throw Error(`Dozvoljeno je najviše 12 priloga.`);let t=new Set,n=0;return e.map(e=>{if(!e||typeof e.name!=`string`||!e.name.trim()||e.name.length>150||/[\\/\x00-\x1f]/.test(e.name)||[`.`,`..`].includes(e.name)||t.has(e.name)||e.role!==void 0&&(typeof e.role!=`string`||e.role.length>100)||typeof e.data!=`string`||e.data.length>4194304||e.data.length%4!=0||!/^[A-Za-z0-9+/]*={0,2}$/.test(e.data))throw Error(`Provjeri naziv i sadržaj priloga.`);if(t.add(e.name),n+=atob(e.data).length,n>3145728)throw Error(`Svi prilozi zajedno mogu zauzeti do 3 MiB.`);return{name:e.name,data:e.data,...e.role?{role:e.role}:{}}})}async function _(e){if(e.size>3145728)throw Error(`Za prilog odaberi datoteku do 3 MiB.`);let t=new Uint8Array(await e.arrayBuffer()),n=``;for(let e=0;e<t.length;e+=16384)n+=String.fromCharCode(...t.subarray(e,e+16384));return{name:e.name,data:btoa(n)}}var v=t();function y(e){if(e.unit.startsWith(`I`))return{kind:`web`,model:e.model,api:e.api,orm:e.orm,request:{...e.request}};if(!e.frames.length)throw Error(`Prvo izvedi barem jedan korak ili pokreni niz ulaza.`);return{kind:`koraci`,source:e.source,inputs:e.frames.map(e=>({...e.input}))}}function b(e,t){if(e===void 0)return{};if(!e||typeof e!=`object`||Array.isArray(e))throw Error(`Neispravan par pokusa.`);let n={},r=e=>typeof e==`string`&&e.length<=15e4;for(let[i,a]of Object.entries(e)){if(i!==`A`&&i!==`B`||!a||typeof a!=`object`)throw Error(`Nepoznata oznaka pokusa.`);if(t&&a.kind===`web`&&r(a.model)&&r(a.api)&&r(a.orm)&&a.request&&[`GET`,`POST`,`PUT`,`DELETE`].includes(a.request.metoda)&&typeof a.request.putanja==`string`&&a.request.putanja.length<=2048&&typeof a.request.tekst==`string`&&a.request.tekst.length<=16e3)n[i]={kind:`web`,model:a.model,api:a.api,orm:a.orm,request:{metoda:a.request.metoda,putanja:a.request.putanja,tekst:a.request.tekst}};else if(!t&&a.kind===`koraci`&&r(a.source)&&Array.isArray(a.inputs)&&a.inputs.length>0&&a.inputs.length<=200&&a.inputs.every(e=>e&&typeof e==`object`&&!Array.isArray(e)&&Object.keys(e).length<=20&&Object.entries(e).every(([e,t])=>e.length<=64&&(typeof t==`boolean`||typeof t==`number`&&Number.isFinite(t)||typeof t==`string`&&t.length<=256||t===null))))n[i]={kind:`koraci`,source:a.source,inputs:a.inputs};else throw Error(`Oštećen izvor ili ulazi spremljenog pokusa.`)}return n}function x(e){let t=Number(e.slice(1));return t<=3?`Za svaki pokus poslužitelj pripremi uređaje P1 i P2 bez mjerenja i pokrene tvoj pokus ORM-a. Između A i B promijeni pokus ili model.`:t===4?`U oba pokusa poslužitelj upiše isto mjerenje u početnu bazu i primijeni tvoju migraciju. Zabilježi A prije promjene modela pa B sa stupcem lokacija.`:t===5?`Oba pokusa počinju s dvama mjerenjima na uređajima P1 i P2. Poslužitelj pokreće tvoj pokus ORM-a i uspoređuje trajne promjene.`:`Za svaki pokus poslužitelj pripremi istu bazu s dvama mjerenjima, zatim ponovno pošalje zahtjev prikazan u HTTP klijentu tvojem API-ju. Između A i B promijeni zahtjev ili program.`}var S=`class Uredaj {
  id!: string;
  naziv!: string;
}
class Mjerenje {
  id!: number;
  uredaj!: Uredaj;
  vrijednost!: number;
  jedinica!: string;
  vrijeme!: number;
}

const uredaj = new EntitySchema({
  name: "Uredaj", target: Uredaj, tableName: "uredaji",
  columns: { id: { type: String, primary: true }, naziv: { type: String } }
});
const mjerenje = new EntitySchema({
  name: "Mjerenje", target: Mjerenje, tableName: "mjerenja",
  columns: {
    id: { type: Number, primary: true, generated: true },
    vrijednost: { type: "real" }, jedinica: { type: String },
    vrijeme: { type: Number }, biljeska: { type: String, default: "servis" }
  },
  relations: {
    uredaj: { type: "many-to-one", target: "Uredaj", nullable: false,
      joinColumn: { name: "uredaj_id" }, onDelete: "RESTRICT" }
  }
});
return [uredaj, mjerenje];`,C=`// Zahtjev ima metodu, putanju i JSON tekst. Baza je TypeORM DataSource.
class UlazniDTO {
  constructor(public uredaj: string, public vrijednost: number,
              public jedinica: string, public vrijeme: number) {}
}
class IzlazniDTO {
  constructor(public id: number, public uredaj: string, public vrijednost: number,
              public jedinica: string, public vrijeme: number) {}
}
const izlaz = (m) => new IzlazniDTO(m.id, m.uredaj.id, m.vrijednost, m.jedinica, m.vrijeme);
async function obradi(zahtjev, baza) {
  const adresa = new URL(zahtjev.putanja, "https://plastenik.test");
  const dijelovi = adresa.pathname.split("/").filter(Boolean);
  if (dijelovi[0] !== "mjerenja" || dijelovi.length > 2) return { status: 404 };
  const id = dijelovi.length === 2 ? Number(dijelovi[1]) : null;
  if (id !== null && (!Number.isInteger(id) || id < 1)) return { status: 404 };
  const mjerenja = baza.getRepository("Mjerenje");
  const uredaji = baza.getRepository("Uredaj");
  const jedan = () => mjerenja.findOne({ where: { id }, relations: { uredaj: true } });
  if (zahtjev.metoda === "GET") {
    if (id !== null) {
      const zapis = await jedan();
      return zapis ? { status: 200, tijelo: izlaz(zapis) } : { status: 404 };
    }
    const upit = mjerenja.createQueryBuilder("m").innerJoinAndSelect("m.uredaj", "u");
    if (adresa.searchParams.has("uredaj"))
      upit.andWhere("u.id = :u", { u: adresa.searchParams.get("uredaj") });
    if (adresa.searchParams.has("od"))
      upit.andWhere("m.vrijeme >= :od", { od: Number(adresa.searchParams.get("od")) });
    if (adresa.searchParams.has("do"))
      upit.andWhere("m.vrijeme <= :do", { do: Number(adresa.searchParams.get("do")) });
    return { status: 200, tijelo: (await upit.orderBy("m.id").getMany()).map(izlaz) };
  }
  if (zahtjev.metoda === "DELETE" && id !== null) {
    const rezultat = await mjerenja.delete(id);
    return { status: rezultat.affected ? 204 : 404 };
  }
  if (!(zahtjev.metoda === "POST" && id === null || zahtjev.metoda === "PUT" && id !== null))
    return { status: 405 };
  let ulaz;
  try {
    const p = JSON.parse(zahtjev.tekst);
    ulaz = new UlazniDTO(p.uredaj, p.vrijednost, p.jedinica, p.vrijeme);
  } catch { return { status: 400, tijelo: { greska: "JSON" } }; }
  if (typeof ulaz.vrijednost !== "number" || !Number.isFinite(ulaz.vrijednost) ||
      ulaz.jedinica !== "°C" || ulaz.vrijednost < -40 || ulaz.vrijednost > 85 ||
      !Number.isSafeInteger(ulaz.vrijeme) || ulaz.vrijeme < 0 || typeof ulaz.uredaj !== "string")
    return { status: 400, tijelo: { greska: "Vrijednost, jedinica, vrijeme ili uređaj." } };
  const uredaj = await uredaji.findOneBy({ id: ulaz.uredaj });
  if (!uredaj) return { status: 400, tijelo: { greska: "Nepoznat uređaj." } };
  if (id !== null && !(await jedan())) return { status: 404 };
  const zapis = await mjerenja.save(mjerenja.create({
    ...(id === null ? {} : { id }), uredaj, vrijednost: ulaz.vrijednost,
    jedinica: ulaz.jedinica, vrijeme: ulaz.vrijeme
  }));
  return { status: id === null ? 201 : 200, tijelo: izlaz(zapis) };
}
return obradi;`,w=`// Slobodan pokus nad vlastitom bazom. Svako pokretanje predstavlja novi uzorak.
const uredaji = baza.getRepository("Uredaj");
const mjerenja = baza.getRepository("Mjerenje");
const uredaj = await uredaji.findOneByOrFail({ id: "P1" });
const zapis = mjerenja.create({
  uredaj, vrijednost: 23.5, jedinica: "°C", vrijeme: 1000
});
await mjerenja.save(zapis);
return await mjerenja.find({ relations: { uredaj: true }, order: { id: "ASC" } });`;function T(e){return e===`I7`?C.replace(`rezultat.affected ? 204 : 404`,`200 /* odredi status za oba rezultata */`):e===`I8`||e===`I13`?C.replace(`ulaz.vrijednost > 85`,`ulaz.vrijednost > 150 /* provjeri radni raspon */`):e===`I11`?C.replace(`tijelo: izlaz(zapis) } :`,`tijelo: zapis } :`):C}var E=S.replace(`naziv!: string;`,`naziv!: string;
  lokacija!: string;`).replace(`naziv: { type: String }`,`naziv: { type: String }, lokacija: { type: String, default: "škola" }`),D=(e,t,n,r=1)=>({key:e,label:t,initial:n,step:r}),O=(e,t,n,r)=>({key:e,label:t,initial:n,choices:r}),k=(e,t,n)=>({key:e,label:t,initial:n}),A=(e,t,n,r)=>({controls:e,samples:t,source:n,probes:r});function j(e){return Object.fromEntries(e.controls.map(e=>[e.key,e.initial]))}function te(e){return e.samples.map((t,n)=>({...j(e),vrijeme:(n+1)*1e3,...t}))}var ne=A([D(`x`,`Dodir X · 0–319`,125),D(`y`,`Dodir Y · 0–239`,100)],[{x:125,y:95},{x:8,y:195},{x:70,y:65}],`// ILI9341 ima 320 × 240 piksela. XPT2046 vraća mjesto dodira.
function korak(u, s) {
  const unutra = u.x >= 70 && u.x <= 250 && u.y >= 65 && u.y <= 165;
  if (unutra) s.relej = !s.relej;
  return { x: u.x, y: u.y, zona: unutra, relej: Boolean(s.relej) };
}`,[[`Dodir mijenja relej`,0,`relej`,!0],[`Vanjski dodir čuva stanje`,1,`relej`,!0],[`Rub zone prima dodir`,2,`relej`,!1]]),re=A([D(`temperatura`,`Temperatura · °C`,24.5,.1)],[20,21,24,23,29,25,120,23.5,26,22].map(e=>({temperatura:e})),`// Broji sve uzorke, a maksimum ažuriraj samo valjanim očitanjem.
function korak(u, s) {
  const valjano = u.temperatura >= -40 && u.temperatura <= 85;
  if (valjano && (s.max === undefined || u.temperatura > s.max)) {
    s.max = u.temperatura; s.vrh = u.vrijeme;
  }
  s.odbijeni = (s.odbijeni || 0) + (valjano ? 0 : 1);
  return { temperatura: u.temperatura, valjano, maksimum: s.max,
    vrijemeMaksimuma: s.vrh, nevaljani: s.odbijeni };
}`,[[`Maksimum valjanih uzoraka`,9,`maksimum`,29],[`Vrijeme maksimuma u ms`,9,`vrijemeMaksimuma`,5e3],[`Označeno nevaljano očitanje`,6,`valjano`,!1]]),ie=A([{key:`govor`,label:`Prijepis naredbe`,initial:`uključi svjetlo`}],[{govor:`uključi svjetlo`},{govor:`otvori prozor`},{govor:`isključi svjetlo`}],`function korak(u, s) {
  const naredba = u.govor.trim().toLocaleLowerCase("hr").replace(/[.!?]+$/, "");
  let namjera = "nepoznata";
  if (naredba === "uključi svjetlo") { s.relej = true; namjera = "uključi"; }
  if (naredba === "isključi svjetlo") { s.relej = false; namjera = "isključi"; }
  return { prijepis: u.govor, namjera, relej: Boolean(s.relej),
    odgovor: namjera === "nepoznata" ? "Ponovi naredbu." : "Naredba izvršena." };
}`,[[`Naredba uključuje izlaz`,0,`relej`,!0],[`Nepoznata uputa čuva stanje`,1,`relej`,!0],[`Naredba isključuje izlaz`,2,`relej`,!1]]),ae=A([O(`veza`,`Pristupna tehnologija`,`Wi-Fi`,[`Wi-Fi`,`BLE`,`NB-IoT`]),D(`metri`,`Udaljenost · m`,20),k(`pristupnik`,`Pristupnik dostupan`,!0),k(`mreza`,`Mreža dostupna`,!0)],[{veza:`Wi-Fi`,metri:20},{veza:`BLE`,metri:8,pristupnik:!1},{veza:`NB-IoT`,metri:1e3}],`// Nastavni profili dosega i energije. Vrijednosti vrijede za ovaj pokus.
function korak(u, s) {
  const profil = { "Wi-Fi": [80, 18], BLE: [15, 2], "NB-IoT": [2000, 9] }[u.veza];
  const most = u.veza !== "BLE" || u.pristupnik;
  const isporuka = u.mreza && u.metri <= profil[0] && most;
  return { veza: u.veza, isporuka, put: u.veza === "BLE" ? "čvor → pristupnik → HTTP" : "čvor → mreža → HTTP",
    energija_mJ: profil[1], domet_m: profil[0] };
}`,[[`Wi-Fi isporučuje na 20 m`,0,`isporuka`,!0],[`BLE treba pristupnik`,1,`isporuka`,!1],[`NB-IoT isporučuje na 1 km`,2,`isporuka`,!0]]),oe=A([O(`uredaj`,`Čvor`,`P1`,[`P1`,`P2`]),D(`temperatura`,`Temperatura · °C`,24.5,.1),D(`vlaga`,`Vlažnost zraka · %`,55),k(`mreza`,`Mreža dostupna`,!0)],[{temperatura:21,vlaga:50},{temperatura:24,vlaga:120},{uredaj:`P2`,temperatura:26,vlaga:61}],`function korak(u, s) {
  const uzorak = { id: u.uredaj + "-" + u.vrijeme, t_C: u.temperatura, RH_posto: u.vlaga };
  const valjano = u.vlaga >= 0 && u.vlaga <= 100 && u.temperatura >= -40 && u.temperatura <= 85;
  const status = !u.mreza ? 0 : valjano ? 201 : 400;
  if (status === 201) s.posljednji = uzorak;
  return { cvor: uzorak, HTTP: status, posluzitelj: s.posljednji || null, preglednik: s.posljednji || null };
}`,[[`Ispravno mjerenje prihvaćeno`,0,`HTTP`,201],[`Nevaljana vlaga odbijena`,1,`HTTP`,400],[`Klijent vidi uzorak drugog čvora`,2,`preglednik.id`,`P2-3000`]]),M=A([D(`adc`,`Senzor tla · ADC`,1200),D(`suho`,`Suha referenca · ADC`,3e3),D(`mokro`,`Mokra referenca · ADC`,1e3),k(`mreza`,`Veza s poslužiteljem`,!0)],[{adc:1e3},{adc:2900,mreza:!1},{adc:2500,mreza:!0}],`function korak(u, s) {
  if (u.suho === u.mokro) throw Error("Odaberi različite referentne točke.");
  const vlaga = Math.round(Math.max(0, Math.min(100, 100*(u.suho-u.adc)/(u.suho-u.mokro))));
  if (u.mreza) s.zadnji = u.vrijeme;
  return { vlagaTla_posto: vlaga, lokalniAlarm: vlaga < 25,
    isporuka: u.mreza, zadnjePrimljeno_ms: s.zadnji ?? null };
}`,[[`Mokra referenca = 100 %`,0,`vlagaTla_posto`,100],[`Lokalni alarm tijekom prekida`,1,`lokalniAlarm`,!0],[`Po povratku veze novi podatak`,2,`zadnjePrimljeno_ms`,3e3]]),N=A([D(`adc`,`Sirovi ADC · 12 bita`,2048)],[0,2048,4095,4600].map(e=>({adc:e})),`function korak(u, s) {
  const sirovo = Math.max(0, Math.min(4095, u.adc));
  const napon = 3.3 * sirovo / 4095;
  return { ulaz: u.adc, napon_V: Number(napon.toFixed(3)), PWM: Math.round(255*sirovo/4095) };
}`,[[`Izlaz za nulu`,0,`PWM`,0],[`Sredina ima polovicu izlaza`,1,`PWM`,128],[`Izlaz ostaje ograničen`,3,`PWM`,255]]),P=A([k(`tipka`,`Tipkalo pritisnuto`,!0),D(`filtar`,`Vrijeme uklanjanja titranja · ms`,30)],[{vrijeme:0,tipka:!1},{vrijeme:100,tipka:!0},{vrijeme:106,tipka:!1},{vrijeme:110,tipka:!0},{vrijeme:300,tipka:!1},{vrijeme:450,tipka:!0}],`function korak(u, s) {
  const brid = u.tipka && !s.prije;
  const prihvat = brid && (s.zadnji === undefined || u.vrijeme - s.zadnji >= u.filtar);
  if (prihvat) {
    s.razmak = s.zadnji === undefined ? null : u.vrijeme-s.zadnji;
    s.zadnji = u.vrijeme; s.broj = (s.broj || 0) + 1;
  }
  s.prije = u.tipka;
  return { brid, prihvat, broj: s.broj || 0, razmak_ms: s.razmak ?? null };
}`,[[`Prvi brid prihvaćen`,1,`broj`,1],[`Titranje isključeno`,3,`broj`,1],[`Razmak prihvaćenih bridova`,5,`razmak_ms`,350]]),F=A([O(`oznaka`,`Oznaka`,`A`,[`A`,`B`,`?`,`bez očitanja`]),D(`vrijedi`,`Oznaka vrijedi do · ms`,4e3),D(`trajanje`,`Otključavanje · ms`,800)],[{vrijeme:100,oznaka:`A`},{vrijeme:1100,oznaka:`bez očitanja`},{vrijeme:1200,oznaka:`?`},{vrijeme:5100,oznaka:`A`}],`function korak(u, s) {
  let odluka = "bez očitanja";
  if (u.oznaka !== "bez očitanja") {
    odluka = u.oznaka !== "A" ? "odbijeno" : u.vrijeme > u.vrijedi ? "isteklo" : "dopušteno";
    if (odluka === "dopušteno") s.do = u.vrijeme + u.trajanje;
  }
  const otvoreno = u.vrijeme < (s.do || 0);
  return { odluka, otvoreno, servo_stupnjevi: otvoreno ? 90 : 0 };
}`,[[`Dopuštena oznaka otvara`,0,`otvoreno`,!0],[`Automatsko zaključavanje`,1,`otvoreno`,!1],[`Istekla dozvola`,3,`odluka`,`isteklo`]]),I=A([O(`uloga`,`Ogledna uloga`,`čitatelj`,[`anoniman`,`čitatelj`,`upravitelj`]),O(`radnja`,`Zahtjev`,`očitaj`,[`očitaj`,`uključi`,`isključi`]),k(`povjerenje`,`Model potvrđuje certifikat`,!0)],[{uloga:`čitatelj`,radnja:`očitaj`},{uloga:`čitatelj`,radnja:`uključi`},{uloga:`upravitelj`,radnja:`uključi`,povjerenje:!1},{uloga:`anoniman`,radnja:`očitaj`},{uloga:`upravitelj`,radnja:`uključi`}],`function korak(u, s) {
  const dozvola = u.povjerenje && (u.uloga === "upravitelj" ||
    u.uloga === "čitatelj" && u.radnja === "očitaj");
  if (dozvola && u.radnja !== "očitaj") s.relej = u.radnja === "uključi";
  return { odluka: dozvola ? "dopušteno" : "odbijeno", relej: Boolean(s.relej) };
}`,[[`Čitanje dopušteno`,0,`odluka`,`dopušteno`],[`Naredba čitatelja odbijena`,1,`odluka`,`odbijeno`],[`Nepouzdana veza odbijena`,2,`odluka`,`odbijeno`],[`Bez identiteta odbijeno`,3,`odluka`,`odbijeno`],[`Upravitelj može upravljati`,4,`relej`,!0]]),L=A([O(`prostor`,`Prostor`,`učionica`,[`učionica`,`skladište`]),D(`lux`,`Osvijetljenost · lx`,195),k(`prisutan`,`Prisutan korisnik`,!0),O(`nacin`,`Način`,`AUTO`,[`AUTO`,`UKLJ`,`ISKLJ`]),D(`prag`,`Prag · lx`,200),D(`histereza`,`Histereza · lx`,0)],[{lux:240},{lux:180},{lux:199},{lux:201},{lux:198},{lux:202},{lux:225},{lux:100,prisutan:!1},{lux:300,nacin:`UKLJ`}],`function korak(u, s) {
  const prije = Boolean(s.relej);
  const prag = prije ? u.prag + u.histereza : u.prag - u.histereza;
  s.relej = u.nacin === "UKLJ" || u.nacin === "AUTO" && u.prisutan && u.lux < prag;
  if (s.relej !== prije) { s.promjene = (s.promjene || 0) + 1; s.odaziv = u.vrijeme; }
  return { prostor: u.prostor, relej: s.relej, promjene: s.promjene || 0, posljednjaPromjena_ms: s.odaziv ?? null };
}`,[[`Tamna prostorija s prisutnošću`,1,`relej`,!0],[`Odlazak gasi izlaz`,7,`relej`,!1],[`Ručna naredba djeluje`,8,`relej`,!0]]),R={Z1:ne,Z2:re,Z3:ie,Z4:ae,Z5:oe,Z6:M,U1:N,U2:P,U3:F,U4:I,U5:I,U6:{...I,source:I.source.replace(`u.povjerenje &&`,`/* Usporedi s uvjetom povjerenja u certifikat. */ true &&`)},U7:L,U8:L,U9:L},z=`self.onmessage=({data})=>{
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
};`;function B(e,t){return e.probes.map(([e,n,r,i])=>{let a=r.split(`.`).reduce((e,t)=>e?.[t],t[n]?.output);return{label:e,pass:a===i,actual:JSON.stringify(a)??`—`,expected:JSON.stringify(i)}})}var V={object:`Zapis`,list:`Popis`,empty:`Popis`,error:`Odgovor`};function H(e,t){if(!n(e,t))throw Error(`Vježba ne pripada odabranoj putanji.`);let r=a(e,t),i=r?.kind===`simulator`&&!l(t)&&t!==`Z5.3`?r.first:t,o=R[i],u=i.startsWith(`I`);return{format:1,path:e,unit:t,...r?.kind===`postaja`?{bench:s()}:{},...t===`Z5.3`?{trials:[],interpretation:``}:{},...l(t)?{station:c()}:{},source:o?.source??``,model:u?S:``,api:u?T([`I7.4`,`I8.3`,`I8.4`,`I11.3`,`I13.3`].includes(t)?``:i):``,orm:u?w:``,request:{metoda:`POST`,putanja:`/mjerenja`,tekst:JSON.stringify({uredaj:`P1`,vrijednost:24.5,jedinica:`°C`,vrijeme:1e3},null,2)},inputs:o?{...j(o),vrijeme:1e3}:{},frames:[],baseline:[],logs:[],evidence:[],checks:[],note:``}}function U(e,t){if(e!==`iot2`)return;let n=a(e,t);if(n?.kind===`simulator`&&n.first.startsWith(`I`))return m(e).filter(e=>e.kind===`simulator`&&e.first.startsWith(`I`)&&e.iot2<n.iot2).at(-1)?.id;let r=i.iot2.filter(e=>e.id.startsWith(`I`)),o=r.findIndex(e=>e.id===t);return o>0?r[o-1].id:void 0}function W(e,t){if(t.path!==`iot2`||U(e.path,e.unit)!==t.unit)throw Error(`Odaberi projekt iz prethodne IoT vježbe.`);return{...H(e.path,e.unit),note:e.note,...t.clientLabels?{clientLabels:{...t.clientLabels}}:{},previousSubmission:void 0,model:t.model,api:t.api,orm:t.orm,bytes:t.bytes?.slice(),experiments:void 0}}function G(e){let t=``;for(let n of e.bytes??[])t+=String.fromCharCode(n);return JSON.stringify({...e,bytes:t?btoa(t):void 0},null,2)}function K(e,t,n){if(e.length>8e6)throw Error(`Datoteka je prevelika za učenički pokus.`);let r=JSON.parse(e),i=r?.format===`labos-putanje4`&&r.version===1?r.work:r,s=H(t,n);if(i.format!==1||i.path!==t||i.unit!==n)throw Error(`Odaberi izvoz upravo ove vježbe i putanje.`);for(let e of[`model`,`api`,`orm`,`source`,`note`]){if(typeof i[e]!=`string`||i[e].length>15e4)throw Error(`Oštećen izvor ili bilješka.`);s[e]=i[e]}if(i.clientLabels!==void 0&&n.startsWith(`I`)){if(!i.clientLabels||!Object.keys(V).every(e=>typeof i.clientLabels[e]==`string`&&i.clientLabels[e].length<=100))throw Error(`Neispravan prikaz odgovora u klijentu.`);s.clientLabels={...V};for(let e of Object.keys(V))s.clientLabels[e]=i.clientLabels[e]}if(n===`I6.1`&&typeof i.importedStart==`string`){let e=atob(i.importedStart);if(e.length>1048576||!e.startsWith(`SQLite format 3\0`))throw Error(`Nevaljana početna baza pokusa.`);s.importedStart=i.importedStart}if(Number.isSafeInteger(i.previousSubmission)&&i.previousSubmission>0&&(s.previousSubmission=i.previousSubmission),typeof i.origin==`string`&&/^[a-f0-9-]{36}$/.test(i.origin)&&(s.origin=i.origin),a(t,n)?.kind===`postaja`&&(s.bench=o(i.bench,n)),a(t,n)?.kind===`postaja`&&i.attachments!==void 0&&(s.attachments=g(i.attachments)),l(n)&&(s.station=f(i.station,n)),n===`Z5.3`){if(s.trials=d(i.trials),![``,`retained`,`replaced`,`removed`].includes(i.interpretation))throw Error(`Nevaljan zaključak pokusa.`);s.interpretation=i.interpretation}if(i.bytes){let e=atob(i.bytes);if(e.length>1048576||!e.startsWith(`SQLite format 3\0`))throw Error(`Nevaljana baza SQLite.`);s.bytes=Uint8Array.from(e,e=>e.charCodeAt(0))}if(!i.request||![`GET`,`POST`,`PUT`,`DELETE`].includes(i.request.metoda)||typeof i.request.putanja!=`string`||typeof i.request.tekst!=`string`)throw Error(`Oštećen zapis HTTP zahtjeva.`);if(s.request=i.request,!i.inputs||typeof i.inputs!=`object`||Array.isArray(i.inputs))throw Error(`Oštećen zapis ulaza.`);for(let e of Object.keys(s.inputs))typeof i.inputs[e]==typeof s.inputs[e]&&(s.inputs[e]=i.inputs[e]);for(let e of[`frames`,`baseline`]){if(!Array.isArray(i[e])||i[e].length>200||!i[e].every(e=>e&&e.input&&e.output&&typeof e.input==`object`&&typeof e.output==`object`))throw Error(`Oštećen trag pokusa.`);s[e]=i[e]}if(!Array.isArray(i.logs)||i.logs.length>100||!i.logs.every(e=>e?.request&&typeof e.request.metoda==`string`&&e.response&&Number.isInteger(e.response.status)))throw Error(`Oštećen HTTP dnevnik.`);if(s.logs=i.logs,i.evidence!==void 0&&(!Array.isArray(i.evidence)||i.evidence.length>16||!i.evidence.every(e=>typeof e==`string`&&e.length<=18e3)))throw Error(`Oštećen zapis sheme baze.`);return s.evidence=i.evidence??[],i.experiments!==void 0&&(s.experiments=b(i.experiments,n.startsWith(`I`))),s}var q;function J(){return q??=new Promise((e,t)=>{let n=indexedDB.open(`labos-putanje-4:`+location.pathname.replace(/index\.html$/,``),1);n.onupgradeneeded=()=>n.result.createObjectStore(`rad`),n.onerror=()=>{q=void 0,t(n.error)},n.onsuccess=()=>{let t=n.result;t.onversionchange=()=>{t.close(),q=void 0},e(t)}})}async function Y(e,t,n=`osobni`){let r=await J();return new Promise((i,a)=>{let o=r.transaction(`rad`).objectStore(`rad`).get(n+`/`+e+`/`+t);o.onsuccess=()=>i(o.result??{revision:0,draft:H(e,t)}),o.onerror=()=>a(o.error)})}async function se(e,t){if(t===void 0)return(await Y(`iot2`,e)).revision?[`osobni`]:[];let n=await J(),r=`skola/`+t+`/`,i=`/iot2/`+e;return new Promise((e,t)=>{let a=n.transaction(`rad`).objectStore(`rad`).getAllKeys(IDBKeyRange.bound(r,r+`￿`));a.onsuccess=()=>e(a.result.filter(e=>typeof e==`string`&&e.endsWith(i)).map(e=>e.slice(0,-i.length)).sort((e,t)=>Number(t.split(`/`).at(-1))-Number(e.split(`/`).at(-1)))),a.onerror=()=>t(a.error)})}async function ce(e,t,n=`osobni`){let r=await J();return new Promise((i,a)=>{let o=r.transaction(`rad`,`readwrite`),s=o.objectStore(`rad`),c=n+`/`+e.path+`/`+e.unit,l=s.get(c),u=!1;l.onsuccess=()=>{(l.result?.revision??0)===t?s.put({revision:t+1,draft:e},c):(u=!0,o.abort())},o.oncomplete=()=>i(t+1),o.onabort=()=>a(u?Error(`Druga je kartica spremila noviju reviziju. Izvezi svoj rad ili učitaj spremljenu reviziju.`):o.error??Error(`Spremanje je prekinuto.`))})}var X=()=>({label:``,first:``,second:``});function le(e){let t=Uint8Array.from(atob(e.data),e=>e.charCodeAt(0)),n=URL.createObjectURL(new Blob([t],{type:`application/octet-stream`})),r=document.createElement(`a`);r.download=e.name,r.href=n,r.click(),setTimeout(()=>URL.revokeObjectURL(n),2e3)}function ue({d:e}){let t=u(e.unit),n=e.bench??s(),r=e.attachments??[],i=p(e.unit,n,r,e.note);return(0,v.jsxs)(`section`,{children:[(0,v.jsxs)(`p`,{children:[t.point,` (`,t.unit,`).`]}),(0,v.jsxs)(`table`,{children:[(0,v.jsx)(`thead`,{children:(0,v.jsxs)(`tr`,{children:[(0,v.jsx)(`th`,{children:`Mjerno mjesto ili uvjet`}),(0,v.jsx)(`th`,{children:t.first}),(0,v.jsx)(`th`,{children:t.second}),(0,v.jsx)(`th`,{children:`Opažanje`})]})}),(0,v.jsx)(`tbody`,{children:n.rows.map((e,t)=>(0,v.jsxs)(`tr`,{children:[(0,v.jsx)(`td`,{children:e.label}),(0,v.jsx)(`td`,{children:e.first}),(0,v.jsx)(`td`,{children:e.second}),(0,v.jsx)(`td`,{children:e.observation})]},t))})]}),(0,v.jsxs)(`p`,{children:[t.calculation,` · `,n.result||`nije uneseno`]}),i.missing.length>0&&(0,v.jsxs)(`p`,{children:[`Potrebno priložiti · `,i.missing.join(`, `)]}),r.map(e=>(0,v.jsx)(`p`,{children:(0,v.jsxs)(`button`,{onClick:()=>le(e),children:[`Preuzmi `,e.role||`prilog`,` · `,e.name]})},e.name)),(0,v.jsxs)(`p`,{children:[`Obrazloženje učenika · `,e.note||`nije uneseno`]})]})}function de({d:e,change:t,busy:n,run:r}){let i=u(e.unit),a=e.bench??s(),o=e.attachments??[],c=Array.from({length:Math.max(i.rows,a.rows.length)},(e,t)=>a.rows[t]??X()),l=p(e.unit,a,o,e.note),[d,f]=(0,h.useState)(i.files[0]??`Dodatni prilog`);function m(e,n,r){t({bench:{...a,rows:c.map((t,i)=>e===i?{...t,[n]:r}:t)}})}return(0,v.jsxs)(`section`,{className:`g4-panel`,children:[(0,v.jsx)(`h2`,{children:`Rad na školskoj postaji`}),(0,v.jsxs)(`p`,{children:[(0,v.jsx)(`b`,{children:`Oprema`}),` · `,i.equipment]}),(0,v.jsxs)(`p`,{children:[(0,v.jsx)(`b`,{children:`Mjerna točka`}),` · `,i.point,` (`,i.unit,`).`]}),(0,v.jsxs)(`p`,{children:[`Za svaki red navedi uvjet ili mjesto mjerenja. `,i.metric===`raw`?`Dodirni tri različite označene točke i prepiši X i Y iz digitalizatora.`:e.unit.startsWith(`Š-U9`)?`Izvedi isti niz podražaja u simulatoru i na postaji. Prebroji promjene stanja releja u oba traga.`:`Prije pokusa upiši očekivanje ili referentno očitanje. Nakon pokusa upiši stvarno očitanje.`,i.metric===`binary`?` Upotrijebi 1 za uključeno, dopušteno ili prepoznato te 0 za suprotan ishod.`:``]}),(0,v.jsxs)(`fieldset`,{disabled:n,children:[(0,v.jsxs)(`legend`,{children:[`Mjerna tablica · `,i.unit]}),c.map((e,t)=>(0,v.jsxs)(`div`,{className:`g4-fields`,children:[(0,v.jsxs)(`label`,{children:[`Uvjet ili mjesto `,t+1,(0,v.jsx)(`input`,{maxLength:120,value:e.label,onChange:e=>m(t,`label`,e.target.value)})]}),[`first`,`second`].map(n=>(0,v.jsxs)(`label`,{children:[i[n],` `,t+1,` (`,i.unit,`)`,(0,v.jsx)(`input`,{inputMode:`decimal`,maxLength:40,value:e[n],onChange:e=>m(t,n,e.target.value)})]},n)),(0,v.jsxs)(`label`,{children:[`Opažanje `,t+1,(0,v.jsx)(`input`,{maxLength:400,value:e.observation??``,onChange:e=>m(t,`observation`,e.target.value)})]})]},t)),(0,v.jsx)(`button`,{disabled:c.length>=24,onClick:()=>t({bench:{...a,rows:[...c,X()]}}),children:`Dodaj mjerni red`}),c.length>i.rows&&(0,v.jsx)(`button`,{onClick:()=>t({bench:{...a,rows:c.slice(0,-1)}}),children:`Ukloni posljednji red`}),(0,v.jsxs)(`label`,{children:[i.calculation,(0,v.jsx)(`input`,{inputMode:`decimal`,maxLength:40,value:a.result,onChange:e=>t({bench:{...a,result:e.target.value}})})]})]}),(0,v.jsxs)(`p`,{children:[l.complete?`Mjerna tablica je popunjena.`:`Potrebni su označeni mjerni parovi (`+i.rows+` ili više) u navedenoj jedinici.`,` `,l.calculated?`Izračun odgovara tablici.`:`Provjeri izračun prema vrijednostima iz tablice.`]}),(0,v.jsxs)(`fieldset`,{disabled:n,children:[(0,v.jsx)(`legend`,{children:`Dokazi izvedbe · do 3 MiB ukupno`}),(0,v.jsxs)(`label`,{children:[`Vrsta priloga`,(0,v.jsx)(`select`,{"aria-label":`Vrsta priloga`,value:d,onChange:e=>f(e.target.value),children:[...i.files,`Dodatni prilog`].map(e=>(0,v.jsx)(`option`,{children:e},e))})]}),(0,v.jsxs)(`label`,{children:[`Dodaj dokaz`,(0,v.jsx)(`input`,{type:`file`,multiple:!0,onChange:e=>{let n=Array.from(e.target.files??[]);e.target.value=``,r(async()=>{if(n.reduce((e,t)=>e+t.size,0)>3145728)throw Error(`Odabrani prilozi prelaze 3 MiB.`);if(n.some(e=>!e.size))throw Error(`Odaberi datoteku koja sadrži dokaz.`);let e=await Promise.all(n.map(async e=>({...await _(e),role:d})));t({attachments:g([...o,...e])})})}})]}),o.map((e,n)=>(0,v.jsxs)(`p`,{children:[e.name,` `,(0,v.jsxs)(`label`,{children:[`Vrsta dokaza`,(0,v.jsx)(`select`,{"aria-label":`Vrsta dokaza za `+e.name,value:e.role??`Dodatni prilog`,onChange:e=>t({attachments:o.map((t,r)=>r===n?{...t,role:e.target.value}:t)}),children:[...i.files,`Dodatni prilog`].map(e=>(0,v.jsx)(`option`,{children:e},e))})]}),` `,(0,v.jsxs)(`button`,{onClick:()=>t({attachments:o.filter((e,t)=>t!==n)}),children:[`Ukloni `,e.name]})]},e.name))]}),l.missing.length>0&&(0,v.jsxs)(`p`,{children:[`Još treba priložiti · `,l.missing.join(`, `)]}),(0,v.jsx)(`p`,{children:`U zapisniku objasni što si očekivao, što si opazio i što može objasniti odstupanje. Nastavnik potvrđuje praktičnu izvedbu i obrazloženje.`})]})}function Z(e,t){let n=JSON.parse(G(e));return n.checks=[],{format:`labos-putanje4`,version:1,id:t,target:`postaja4`,work:n}}function Q(e){let{path:t,unit:n}=e.work;if(t!==`iot2`&&t!==`us2`||typeof n!=`string`||!r(t).some(e=>e.id===n))throw Error(`Nepoznata putanja ili vježba školske snimke.`);return K(JSON.stringify(e.work),t,n)}function $(e){let t=e;if(!t||t.format!==`labos-putanje4`||t.version!==1||typeof t.id!=`string`||!t.id||t.target!==`postaja4`||!t.work)throw Error(`Nevaljana školska snimka putanje.`);return Q(t),t}function fe(e){return e===`iot2`||e===`us2`}var pe=ee({database:`labos-putanje4-skola`,session:`labos-putanje4-dodjela`,parse:$,matches:(e,t,n)=>n===`postaja4`&&e.work.path===t.work.path&&e.work.unit===t.work.unit});export{E as C,x as E,C as S,y as T,j as _,Q as a,R as b,V as c,G as d,se as f,ce as g,W as h,pe as i,H as l,Y as m,fe as n,ue as o,U as p,$ as r,de as s,Z as t,K as u,B as v,S as w,te as x,z as y};