import{t as e}from"./experimentSchool-C--uSF00.js";import{M as t,N as n}from"./index-CVuRzvZV.js";function r(e){if(e.unit.startsWith(`I`))return{kind:`web`,model:e.model,api:e.api,orm:e.orm,request:{...e.request}};if(!e.frames.length)throw Error(`Prvo izvedi barem jedan korak ili pokreni niz ulaza.`);return{kind:`koraci`,source:e.source,inputs:e.frames.map(e=>({...e.input}))}}function i(e,t){if(e===void 0)return{};if(!e||typeof e!=`object`||Array.isArray(e))throw Error(`Neispravan par pokusa.`);let n={},r=e=>typeof e==`string`&&e.length<=15e4;for(let[i,a]of Object.entries(e)){if(i!==`A`&&i!==`B`||!a||typeof a!=`object`)throw Error(`Nepoznata oznaka pokusa.`);if(t&&a.kind===`web`&&r(a.model)&&r(a.api)&&r(a.orm)&&a.request&&[`GET`,`POST`,`PUT`,`DELETE`].includes(a.request.metoda)&&typeof a.request.putanja==`string`&&a.request.putanja.length<=2048&&typeof a.request.tekst==`string`&&a.request.tekst.length<=16e3)n[i]={kind:`web`,model:a.model,api:a.api,orm:a.orm,request:{metoda:a.request.metoda,putanja:a.request.putanja,tekst:a.request.tekst}};else if(!t&&a.kind===`koraci`&&r(a.source)&&Array.isArray(a.inputs)&&a.inputs.length>0&&a.inputs.length<=200&&a.inputs.every(e=>e&&typeof e==`object`&&!Array.isArray(e)&&Object.keys(e).length<=20&&Object.entries(e).every(([e,t])=>e.length<=64&&(typeof t==`boolean`||typeof t==`number`&&Number.isFinite(t)||typeof t==`string`&&t.length<=256||t===null))))n[i]={kind:`koraci`,source:a.source,inputs:a.inputs};else throw Error(`Oštećen izvor ili ulazi spremljenog pokusa.`)}return n}function a(e){let t=Number(e.slice(1));return t<=3?`Za svaki pokus poslužitelj pripremi uređaje P1 i P2 bez mjerenja i pokrene tvoj pokus ORM-a. Između A i B promijeni pokus ili model.`:t===4?`U oba pokusa poslužitelj upiše isto mjerenje u početnu bazu i primijeni tvoju migraciju. Zabilježi A prije promjene modela pa B sa stupcem lokacija.`:t===5?`Oba pokusa počinju s dvama mjerenjima na uređajima P1 i P2. Poslužitelj pokreće tvoj pokus ORM-a i uspoređuje trajne promjene.`:`Za svaki pokus poslužitelj pripremi istu bazu s dvama mjerenjima, zatim ponovno pošalje zahtjev prikazan u HTTP klijentu tvojem API-ju. Između A i B promijeni zahtjev ili program.`}var o=`class Uredaj {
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
return [uredaj, mjerenje];`,s=`// Zahtjev ima metodu, putanju i JSON tekst. Baza je TypeORM DataSource.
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
return obradi;`,c=`// Slobodan pokus nad vlastitom bazom. Svako pokretanje predstavlja novi uzorak.
const uredaji = baza.getRepository("Uredaj");
const mjerenja = baza.getRepository("Mjerenje");
const uredaj = await uredaji.findOneByOrFail({ id: "P1" });
const zapis = mjerenja.create({
  uredaj, vrijednost: 23.5, jedinica: "°C", vrijeme: 1000
});
await mjerenja.save(zapis);
return await mjerenja.find({ relations: { uredaj: true }, order: { id: "ASC" } });`;function l(e){return e===`I7`?s.replace(`rezultat.affected ? 204 : 404`,`200 /* odredi status za oba rezultata */`):e===`I8`||e===`I13`?s.replace(`ulaz.vrijednost > 85`,`ulaz.vrijednost > 150 /* provjeri radni raspon */`):e===`I11`?s.replace(`tijelo: izlaz(zapis) } :`,`tijelo: zapis } :`):s}var u=(e,t,n,r=1)=>({key:e,label:t,initial:n,step:r}),d=(e,t,n,r)=>({key:e,label:t,initial:n,choices:r}),f=(e,t,n)=>({key:e,label:t,initial:n}),p=(e,t,n,r)=>({controls:e,samples:t,source:n,probes:r});function m(e){return Object.fromEntries(e.controls.map(e=>[e.key,e.initial]))}function h(e){return e.samples.map((t,n)=>({...m(e),vrijeme:(n+1)*1e3,...t}))}var g=p([u(`x`,`Dodir X · 0–319`,125),u(`y`,`Dodir Y · 0–239`,100)],[{x:125,y:95},{x:8,y:195},{x:70,y:65}],`// ILI9341 ima 320 × 240 piksela. XPT2046 vraća mjesto dodira.
function korak(u, s) {
  const unutra = u.x >= 70 && u.x <= 250 && u.y >= 65 && u.y <= 165;
  if (unutra) s.relej = !s.relej;
  return { x: u.x, y: u.y, zona: unutra, relej: Boolean(s.relej) };
}`,[[`Dodir mijenja relej`,0,`relej`,!0],[`Vanjski dodir čuva stanje`,1,`relej`,!0],[`Rub zone prima dodir`,2,`relej`,!1]]),_=p([u(`temperatura`,`Temperatura · °C`,24.5,.1)],[20,21,24,23,29,25,120,23.5,26,22].map(e=>({temperatura:e})),`// Broji sve uzorke, a maksimum ažuriraj samo valjanim očitanjem.
function korak(u, s) {
  const valjano = u.temperatura >= -40 && u.temperatura <= 85;
  if (valjano && (s.max === undefined || u.temperatura > s.max)) {
    s.max = u.temperatura; s.vrh = u.vrijeme;
  }
  s.odbijeni = (s.odbijeni || 0) + (valjano ? 0 : 1);
  return { temperatura: u.temperatura, valjano, maksimum: s.max,
    vrijemeMaksimuma: s.vrh, nevaljani: s.odbijeni };
}`,[[`Maksimum valjanih uzoraka`,9,`maksimum`,29],[`Vrijeme maksimuma u ms`,9,`vrijemeMaksimuma`,5e3],[`Označeno nevaljano očitanje`,6,`valjano`,!1]]),v=p([{key:`govor`,label:`Prijepis naredbe`,initial:`uključi svjetlo`}],[{govor:`uključi svjetlo`},{govor:`otvori prozor`},{govor:`isključi svjetlo`}],`function korak(u, s) {
  const naredba = u.govor.trim().toLocaleLowerCase("hr").replace(/[.!?]+$/, "");
  let namjera = "nepoznata";
  if (naredba === "uključi svjetlo") { s.relej = true; namjera = "uključi"; }
  if (naredba === "isključi svjetlo") { s.relej = false; namjera = "isključi"; }
  return { prijepis: u.govor, namjera, relej: Boolean(s.relej),
    odgovor: namjera === "nepoznata" ? "Ponovi naredbu." : "Naredba izvršena." };
}`,[[`Naredba uključuje izlaz`,0,`relej`,!0],[`Nepoznata uputa čuva stanje`,1,`relej`,!0],[`Naredba isključuje izlaz`,2,`relej`,!1]]),y=p([d(`veza`,`Pristupna tehnologija`,`Wi-Fi`,[`Wi-Fi`,`BLE`,`NB-IoT`]),u(`metri`,`Udaljenost · m`,20),f(`pristupnik`,`Pristupnik dostupan`,!0),f(`mreza`,`Mreža dostupna`,!0)],[{veza:`Wi-Fi`,metri:20},{veza:`BLE`,metri:8,pristupnik:!1},{veza:`NB-IoT`,metri:1e3}],`// Nastavni profili dosega i energije. Vrijednosti vrijede za ovaj pokus.
function korak(u, s) {
  const profil = { "Wi-Fi": [80, 18], BLE: [15, 2], "NB-IoT": [2000, 9] }[u.veza];
  const most = u.veza !== "BLE" || u.pristupnik;
  const isporuka = u.mreza && u.metri <= profil[0] && most;
  return { veza: u.veza, isporuka, put: u.veza === "BLE" ? "čvor → pristupnik → HTTP" : "čvor → mreža → HTTP",
    energija_mJ: profil[1], domet_m: profil[0] };
}`,[[`Wi-Fi isporučuje na 20 m`,0,`isporuka`,!0],[`BLE treba pristupnik`,1,`isporuka`,!1],[`NB-IoT isporučuje na 1 km`,2,`isporuka`,!0]]),b=p([d(`uredaj`,`Čvor`,`P1`,[`P1`,`P2`]),u(`temperatura`,`Temperatura · °C`,24.5,.1),u(`vlaga`,`Vlažnost zraka · %`,55),f(`mreza`,`Mreža dostupna`,!0)],[{temperatura:21,vlaga:50},{temperatura:24,vlaga:120},{uredaj:`P2`,temperatura:26,vlaga:61}],`function korak(u, s) {
  const uzorak = { id: u.uredaj + "-" + u.vrijeme, t_C: u.temperatura, RH_posto: u.vlaga };
  const valjano = u.vlaga >= 0 && u.vlaga <= 100 && u.temperatura >= -40 && u.temperatura <= 85;
  const status = !u.mreza ? 0 : valjano ? 201 : 400;
  if (status === 201) s.posljednji = uzorak;
  return { cvor: uzorak, HTTP: status, posluzitelj: s.posljednji || null, preglednik: s.posljednji || null };
}`,[[`Ispravno mjerenje prihvaćeno`,0,`HTTP`,201],[`Nevaljana vlaga odbijena`,1,`HTTP`,400],[`Klijent vidi uzorak drugog čvora`,2,`preglednik.id`,`P2-3000`]]),x=p([u(`adc`,`Senzor tla · ADC`,1200),u(`suho`,`Suha referenca · ADC`,3e3),u(`mokro`,`Mokra referenca · ADC`,1e3),f(`mreza`,`Veza s poslužiteljem`,!0)],[{adc:1e3},{adc:2900,mreza:!1},{adc:2500,mreza:!0}],`function korak(u, s) {
  if (u.suho === u.mokro) throw Error("Odaberi različite referentne točke.");
  const vlaga = Math.round(Math.max(0, Math.min(100, 100*(u.suho-u.adc)/(u.suho-u.mokro))));
  if (u.mreza) s.zadnji = u.vrijeme;
  return { vlagaTla_posto: vlaga, lokalniAlarm: vlaga < 25,
    isporuka: u.mreza, zadnjePrimljeno_ms: s.zadnji ?? null };
}`,[[`Mokra referenca = 100 %`,0,`vlagaTla_posto`,100],[`Lokalni alarm tijekom prekida`,1,`lokalniAlarm`,!0],[`Po povratku veze novi podatak`,2,`zadnjePrimljeno_ms`,3e3]]),S=p([u(`adc`,`Sirovi ADC · 12 bita`,2048)],[0,2048,4095,4600].map(e=>({adc:e})),`function korak(u, s) {
  const sirovo = Math.max(0, Math.min(4095, u.adc));
  const napon = 3.3 * sirovo / 4095;
  return { ulaz: u.adc, napon_V: Number(napon.toFixed(3)), PWM: Math.round(255*sirovo/4095) };
}`,[[`Izlaz za nulu`,0,`PWM`,0],[`Sredina ima polovicu izlaza`,1,`PWM`,128],[`Izlaz ostaje ograničen`,3,`PWM`,255]]),C=p([f(`tipka`,`Tipkalo pritisnuto`,!0),u(`filtar`,`Vrijeme uklanjanja titranja · ms`,30)],[{vrijeme:0,tipka:!1},{vrijeme:100,tipka:!0},{vrijeme:106,tipka:!1},{vrijeme:110,tipka:!0},{vrijeme:300,tipka:!1},{vrijeme:450,tipka:!0}],`function korak(u, s) {
  const brid = u.tipka && !s.prije;
  const prihvat = brid && (s.zadnji === undefined || u.vrijeme - s.zadnji >= u.filtar);
  if (prihvat) {
    s.razmak = s.zadnji === undefined ? null : u.vrijeme-s.zadnji;
    s.zadnji = u.vrijeme; s.broj = (s.broj || 0) + 1;
  }
  s.prije = u.tipka;
  return { brid, prihvat, broj: s.broj || 0, razmak_ms: s.razmak ?? null };
}`,[[`Prvi brid prihvaćen`,1,`broj`,1],[`Titranje isključeno`,3,`broj`,1],[`Razmak prihvaćenih bridova`,5,`razmak_ms`,350]]),w=p([d(`oznaka`,`Oznaka`,`A`,[`A`,`B`,`?`,`bez očitanja`]),u(`vrijedi`,`Oznaka vrijedi do · ms`,4e3),u(`trajanje`,`Otključavanje · ms`,800)],[{vrijeme:100,oznaka:`A`},{vrijeme:1100,oznaka:`bez očitanja`},{vrijeme:1200,oznaka:`?`},{vrijeme:5100,oznaka:`A`}],`function korak(u, s) {
  let odluka = "bez očitanja";
  if (u.oznaka !== "bez očitanja") {
    odluka = u.oznaka !== "A" ? "odbijeno" : u.vrijeme > u.vrijedi ? "isteklo" : "dopušteno";
    if (odluka === "dopušteno") s.do = u.vrijeme + u.trajanje;
  }
  const otvoreno = u.vrijeme < (s.do || 0);
  return { odluka, otvoreno, servo_stupnjevi: otvoreno ? 90 : 0 };
}`,[[`Dopuštena oznaka otvara`,0,`otvoreno`,!0],[`Automatsko zaključavanje`,1,`otvoreno`,!1],[`Istekla dozvola`,3,`odluka`,`isteklo`]]),T=p([d(`uloga`,`Ogledna uloga`,`čitatelj`,[`anoniman`,`čitatelj`,`upravitelj`]),d(`radnja`,`Zahtjev`,`očitaj`,[`očitaj`,`uključi`,`isključi`]),f(`povjerenje`,`Model potvrđuje certifikat`,!0)],[{uloga:`čitatelj`,radnja:`očitaj`},{uloga:`čitatelj`,radnja:`uključi`},{uloga:`upravitelj`,radnja:`uključi`,povjerenje:!1},{uloga:`anoniman`,radnja:`očitaj`},{uloga:`upravitelj`,radnja:`uključi`}],`function korak(u, s) {
  const dozvola = u.povjerenje && (u.uloga === "upravitelj" ||
    u.uloga === "čitatelj" && u.radnja === "očitaj");
  if (dozvola && u.radnja !== "očitaj") s.relej = u.radnja === "uključi";
  return { odluka: dozvola ? "dopušteno" : "odbijeno", relej: Boolean(s.relej) };
}`,[[`Čitanje dopušteno`,0,`odluka`,`dopušteno`],[`Naredba čitatelja odbijena`,1,`odluka`,`odbijeno`],[`Nepouzdana veza odbijena`,2,`odluka`,`odbijeno`],[`Bez identiteta odbijeno`,3,`odluka`,`odbijeno`],[`Upravitelj može upravljati`,4,`relej`,!0]]),E=p([d(`prostor`,`Prostor`,`učionica`,[`učionica`,`skladište`]),u(`lux`,`Osvijetljenost · lx`,195),f(`prisutan`,`Prisutan korisnik`,!0),d(`nacin`,`Način`,`AUTO`,[`AUTO`,`UKLJ`,`ISKLJ`]),u(`prag`,`Prag · lx`,200),u(`histereza`,`Histereza · lx`,0)],[{lux:240},{lux:180},{lux:199},{lux:201},{lux:198},{lux:202},{lux:225},{lux:100,prisutan:!1},{lux:300,nacin:`UKLJ`}],`function korak(u, s) {
  const prije = Boolean(s.relej);
  const prag = prije ? u.prag + u.histereza : u.prag - u.histereza;
  s.relej = u.nacin === "UKLJ" || u.nacin === "AUTO" && u.prisutan && u.lux < prag;
  if (s.relej !== prije) { s.promjene = (s.promjene || 0) + 1; s.odaziv = u.vrijeme; }
  return { prostor: u.prostor, relej: s.relej, promjene: s.promjene || 0, posljednjaPromjena_ms: s.odaziv ?? null };
}`,[[`Tamna prostorija s prisutnošću`,1,`relej`,!0],[`Odlazak gasi izlaz`,7,`relej`,!1],[`Ručna naredba djeluje`,8,`relej`,!0]]),D={Z1:g,Z2:_,Z3:v,Z4:y,Z5:b,Z6:x,U1:S,U2:C,U3:w,U4:T,U5:T,U6:{...T,source:T.source.replace(`u.povjerenje &&`,`/* Usporedi s uvjetom povjerenja u certifikat. */ true &&`)},U7:E,U8:E,U9:E},O=`self.onmessage=({data})=>{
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
};`;function k(e,t){return e.probes.map(([e,n,r,i])=>{let a=r.split(`.`).reduce((e,t)=>e?.[t],t[n]?.output);return{label:e,pass:a===i,actual:JSON.stringify(a)??`—`,expected:JSON.stringify(i)}})}function A(e,t){if(!n[e].some(e=>e.id===t))throw Error(`Vježba ne pripada odabranoj putanji.`);let r=D[t];return{format:1,path:e,unit:t,source:r?.source??``,model:r?``:o,api:r?``:l(t),orm:r?``:c,request:{metoda:`POST`,putanja:`/mjerenja`,tekst:JSON.stringify({uredaj:`P1`,vrijednost:24.5,jedinica:`°C`,vrijeme:1e3},null,2)},inputs:r?{...m(r),vrijeme:1e3}:{},frames:[],baseline:[],logs:[],evidence:[],checks:[],note:``}}function j(e,t){if(e!==`iot2`)return;let r=n.iot2.filter(e=>e.id.startsWith(`I`)),i=r.findIndex(e=>e.id===t);return i>0?r[i-1].id:void 0}function M(e,t){if(t.path!==`iot2`||j(e.path,e.unit)!==t.unit)throw Error(`Odaberi projekt iz prethodne IoT vježbe.`);return{...A(e.path,e.unit),note:e.note,model:t.model,api:t.api,orm:t.orm,bytes:t.bytes?.slice(),experiments:void 0}}function N(e){let t=``;for(let n of e.bytes??[])t+=String.fromCharCode(n);return JSON.stringify({...e,bytes:t?btoa(t):void 0},null,2)}function P(e,n,r){if(e.length>8e6)throw Error(`Datoteka je prevelika za učenički pokus.`);let a=JSON.parse(e),o=a?.format===`labos-putanje4`&&a.version===1?a.work:a,s=A(n,r);if(o.format!==1||o.path!==n||o.unit!==r||!t.has(r))throw Error(`Odaberi izvoz upravo ove vježbe i putanje.`);for(let e of[`model`,`api`,`orm`,`source`,`note`]){if(typeof o[e]!=`string`||o[e].length>15e4)throw Error(`Oštećen izvor ili bilješka.`);s[e]=o[e]}if(o.bytes){let e=atob(o.bytes);if(e.length>1048576||!e.startsWith(`SQLite format 3\0`))throw Error(`Nevaljana baza SQLite.`);s.bytes=Uint8Array.from(e,e=>e.charCodeAt(0))}if(!o.request||![`GET`,`POST`,`PUT`,`DELETE`].includes(o.request.metoda)||typeof o.request.putanja!=`string`||typeof o.request.tekst!=`string`)throw Error(`Oštećen zapis HTTP zahtjeva.`);if(s.request=o.request,!o.inputs||typeof o.inputs!=`object`||Array.isArray(o.inputs))throw Error(`Oštećen zapis ulaza.`);for(let e of Object.keys(s.inputs))typeof o.inputs[e]==typeof s.inputs[e]&&(s.inputs[e]=o.inputs[e]);for(let e of[`frames`,`baseline`]){if(!Array.isArray(o[e])||o[e].length>200||!o[e].every(e=>e&&e.input&&e.output&&typeof e.input==`object`&&typeof e.output==`object`))throw Error(`Oštećen trag pokusa.`);s[e]=o[e]}if(!Array.isArray(o.logs)||o.logs.length>100||!o.logs.every(e=>e?.request&&typeof e.request.metoda==`string`&&e.response&&Number.isInteger(e.response.status)))throw Error(`Oštećen HTTP dnevnik.`);if(s.logs=o.logs,o.evidence!==void 0&&(!Array.isArray(o.evidence)||o.evidence.length>16||!o.evidence.every(e=>typeof e==`string`&&e.length<=18e3)))throw Error(`Oštećen zapis sheme baze.`);return s.evidence=o.evidence??[],o.experiments!==void 0&&(s.experiments=i(o.experiments,r.startsWith(`I`))),s}var F;function I(){return F??=new Promise((e,t)=>{let n=indexedDB.open(`labos-putanje-4:`+location.pathname.replace(/index\.html$/,``),1);n.onupgradeneeded=()=>n.result.createObjectStore(`rad`),n.onerror=()=>{F=void 0,t(n.error)},n.onsuccess=()=>{let t=n.result;t.onversionchange=()=>{t.close(),F=void 0},e(t)}})}async function L(e,t,n=`osobni`){let r=await I();return new Promise((i,a)=>{let o=r.transaction(`rad`).objectStore(`rad`).get(n+`/`+e+`/`+t);o.onsuccess=()=>i(o.result??{revision:0,draft:A(e,t)}),o.onerror=()=>a(o.error)})}async function R(e,t){if(t===void 0)return(await L(`iot2`,e)).revision?[`osobni`]:[];let n=await I(),r=`skola/`+t+`/`,i=`/iot2/`+e;return new Promise((e,t)=>{let a=n.transaction(`rad`).objectStore(`rad`).getAllKeys(IDBKeyRange.bound(r,r+`￿`));a.onsuccess=()=>e(a.result.filter(e=>typeof e==`string`&&e.endsWith(i)).map(e=>e.slice(0,-i.length)).sort((e,t)=>Number(t.split(`/`).at(-1))-Number(e.split(`/`).at(-1)))),a.onerror=()=>t(a.error)})}async function z(e,t,n=`osobni`){let r=await I();return new Promise((i,a)=>{let o=r.transaction(`rad`,`readwrite`),s=o.objectStore(`rad`),c=n+`/`+e.path+`/`+e.unit,l=s.get(c),u=!1;l.onsuccess=()=>{(l.result?.revision??0)===t?s.put({revision:t+1,draft:e},c):(u=!0,o.abort())},o.oncomplete=()=>i(t+1),o.onabort=()=>a(u?Error(`Druga je kartica spremila noviju reviziju. Izvezi svoj rad ili učitaj spremljenu reviziju.`):o.error??Error(`Spremanje je prekinuto.`))})}function B(e,t){let n=JSON.parse(N(e));return n.checks=[],{format:`labos-putanje4`,version:1,id:t,target:`postaja4`,work:n}}function V(e){let{path:t,unit:r}=e.work;if(t!==`iot2`&&t!==`us2`||typeof r!=`string`||!n[t].some(e=>e.id===r))throw Error(`Nepoznata putanja ili vježba školske snimke.`);return P(JSON.stringify(e.work),t,r)}function H(e){let t=e;if(!t||t.format!==`labos-putanje4`||t.version!==1||typeof t.id!=`string`||!t.id||t.target!==`postaja4`||!t.work)throw Error(`Nevaljana školska snimka putanje.`);return V(t),t}function U(e){return e===`iot2`||e===`us2`}var W=e({database:`labos-putanje4-skola`,session:`labos-putanje4-dodjela`,parse:H,matches:(e,t,n)=>n===`postaja4`&&e.work.path===t.work.path&&e.work.unit===t.work.unit});export{a as S,D as _,V as a,o as b,N as c,L as d,M as f,O as g,k as h,W as i,R as l,m,U as n,A as o,z as p,H as r,P as s,B as t,j as u,h as v,r as x,s as y};