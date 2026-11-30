import{t as e}from"./experimentSchool-D9g7rGNF.js";import{M as t,j as n}from"./index-BVpE8cwb.js";var r=`class Uredaj {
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
return [uredaj, mjerenje];`,i=`// Zahtjev ima metodu, putanju i JSON tekst. Baza je TypeORM DataSource.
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
return obradi;`,a=`// Slobodan pokus nad vlastitom bazom. Svako pokretanje predstavlja novi uzorak.
const uredaji = baza.getRepository("Uredaj");
const mjerenja = baza.getRepository("Mjerenje");
const uredaj = await uredaji.findOneByOrFail({ id: "P1" });
const zapis = mjerenja.create({
  uredaj, vrijednost: 23.5, jedinica: "°C", vrijeme: 1000
});
await mjerenja.save(zapis);
return await mjerenja.find({ relations: { uredaj: true }, order: { id: "ASC" } });`;function o(e){return e===`I7`?i.replace(`rezultat.affected ? 204 : 404`,`200 /* odredi status za oba rezultata */`):e===`I8`||e===`I13`?i.replace(`ulaz.vrijednost > 85`,`ulaz.vrijednost > 150 /* provjeri radni raspon */`):e===`I11`?i.replace(`tijelo: izlaz(zapis) } :`,`tijelo: zapis } :`):i}var s=(e,t,n,r=1)=>({key:e,label:t,initial:n,step:r}),c=(e,t,n,r)=>({key:e,label:t,initial:n,choices:r}),l=(e,t,n)=>({key:e,label:t,initial:n}),u=(e,t,n,r)=>({controls:e,samples:t,source:n,probes:r});function d(e){return Object.fromEntries(e.controls.map(e=>[e.key,e.initial]))}function f(e){return e.samples.map((t,n)=>({...d(e),vrijeme:(n+1)*1e3,...t}))}var p=u([s(`x`,`Dodir X · 0–319`,125),s(`y`,`Dodir Y · 0–239`,100)],[{x:125,y:95},{x:8,y:195},{x:70,y:65}],`// ILI9341 ima 320 × 240 piksela. XPT2046 vraća mjesto dodira.
function korak(u, s) {
  const unutra = u.x >= 70 && u.x <= 250 && u.y >= 65 && u.y <= 165;
  if (unutra) s.relej = !s.relej;
  return { x: u.x, y: u.y, zona: unutra, relej: Boolean(s.relej) };
}`,[[`Dodir mijenja relej`,0,`relej`,!0],[`Vanjski dodir čuva stanje`,1,`relej`,!0],[`Rub zone prima dodir`,2,`relej`,!1]]),m=u([s(`temperatura`,`Temperatura · °C`,24.5,.1)],[20,21,24,23,29,25,120,23.5,26,22].map(e=>({temperatura:e})),`// Broji sve uzorke, a maksimum ažuriraj samo valjanim očitanjem.
function korak(u, s) {
  const valjano = u.temperatura >= -40 && u.temperatura <= 85;
  if (valjano && (s.max === undefined || u.temperatura > s.max)) {
    s.max = u.temperatura; s.vrh = u.vrijeme;
  }
  s.odbijeni = (s.odbijeni || 0) + (valjano ? 0 : 1);
  return { temperatura: u.temperatura, valjano, maksimum: s.max,
    vrijemeMaksimuma: s.vrh, nevaljani: s.odbijeni };
}`,[[`Maksimum valjanih uzoraka`,9,`maksimum`,29],[`Vrijeme maksimuma u ms`,9,`vrijemeMaksimuma`,5e3],[`Označeno nevaljano očitanje`,6,`valjano`,!1]]),h=u([{key:`govor`,label:`Prijepis naredbe`,initial:`uključi svjetlo`}],[{govor:`uključi svjetlo`},{govor:`otvori prozor`},{govor:`isključi svjetlo`}],`function korak(u, s) {
  const naredba = u.govor.trim().toLocaleLowerCase("hr").replace(/[.!?]+$/, "");
  let namjera = "nepoznata";
  if (naredba === "uključi svjetlo") { s.relej = true; namjera = "uključi"; }
  if (naredba === "isključi svjetlo") { s.relej = false; namjera = "isključi"; }
  return { prijepis: u.govor, namjera, relej: Boolean(s.relej),
    odgovor: namjera === "nepoznata" ? "Ponovi naredbu." : "Naredba izvršena." };
}`,[[`Naredba uključuje izlaz`,0,`relej`,!0],[`Nepoznata uputa čuva stanje`,1,`relej`,!0],[`Naredba isključuje izlaz`,2,`relej`,!1]]),g=u([c(`veza`,`Pristupna tehnologija`,`Wi-Fi`,[`Wi-Fi`,`BLE`,`NB-IoT`]),s(`metri`,`Udaljenost · m`,20),l(`pristupnik`,`Pristupnik dostupan`,!0),l(`mreza`,`Mreža dostupna`,!0)],[{veza:`Wi-Fi`,metri:20},{veza:`BLE`,metri:8,pristupnik:!1},{veza:`NB-IoT`,metri:1e3}],`// Nastavni profili dosega i energije. Vrijednosti vrijede za ovaj pokus.
function korak(u, s) {
  const profil = { "Wi-Fi": [80, 18], BLE: [15, 2], "NB-IoT": [2000, 9] }[u.veza];
  const most = u.veza !== "BLE" || u.pristupnik;
  const isporuka = u.mreza && u.metri <= profil[0] && most;
  return { veza: u.veza, isporuka, put: u.veza === "BLE" ? "čvor → pristupnik → HTTP" : "čvor → mreža → HTTP",
    energija_mJ: profil[1], domet_m: profil[0] };
}`,[[`Wi-Fi isporučuje na 20 m`,0,`isporuka`,!0],[`BLE treba pristupnik`,1,`isporuka`,!1],[`NB-IoT isporučuje na 1 km`,2,`isporuka`,!0]]),_=u([c(`uredaj`,`Čvor`,`P1`,[`P1`,`P2`]),s(`temperatura`,`Temperatura · °C`,24.5,.1),s(`vlaga`,`Vlažnost zraka · %`,55),l(`mreza`,`Mreža dostupna`,!0)],[{temperatura:21,vlaga:50},{temperatura:24,vlaga:120},{uredaj:`P2`,temperatura:26,vlaga:61}],`function korak(u, s) {
  const uzorak = { id: u.uredaj + "-" + u.vrijeme, t_C: u.temperatura, RH_posto: u.vlaga };
  const valjano = u.vlaga >= 0 && u.vlaga <= 100 && u.temperatura >= -40 && u.temperatura <= 85;
  const status = !u.mreza ? 0 : valjano ? 201 : 400;
  if (status === 201) s.posljednji = uzorak;
  return { cvor: uzorak, HTTP: status, posluzitelj: s.posljednji || null, preglednik: s.posljednji || null };
}`,[[`Ispravno mjerenje prihvaćeno`,0,`HTTP`,201],[`Nevaljana vlaga odbijena`,1,`HTTP`,400],[`Klijent vidi uzorak drugog čvora`,2,`preglednik.id`,`P2-3000`]]),v=u([s(`adc`,`Senzor tla · ADC`,1200),s(`suho`,`Suha referenca · ADC`,3e3),s(`mokro`,`Mokra referenca · ADC`,1e3),l(`mreza`,`Veza s poslužiteljem`,!0)],[{adc:1e3},{adc:2900,mreza:!1},{adc:2500,mreza:!0}],`function korak(u, s) {
  if (u.suho === u.mokro) throw Error("Odaberi različite referentne točke.");
  const vlaga = Math.round(Math.max(0, Math.min(100, 100*(u.suho-u.adc)/(u.suho-u.mokro))));
  if (u.mreza) s.zadnji = u.vrijeme;
  return { vlagaTla_posto: vlaga, lokalniAlarm: vlaga < 25,
    isporuka: u.mreza, zadnjePrimljeno_ms: s.zadnji ?? null };
}`,[[`Mokra referenca = 100 %`,0,`vlagaTla_posto`,100],[`Lokalni alarm tijekom prekida`,1,`lokalniAlarm`,!0],[`Po povratku veze novi podatak`,2,`zadnjePrimljeno_ms`,3e3]]),y=u([s(`adc`,`Sirovi ADC · 12 bita`,2048)],[0,2048,4095,4600].map(e=>({adc:e})),`function korak(u, s) {
  const sirovo = Math.max(0, Math.min(4095, u.adc));
  const napon = 3.3 * sirovo / 4095;
  return { ulaz: u.adc, napon_V: Number(napon.toFixed(3)), PWM: Math.round(255*sirovo/4095) };
}`,[[`Izlaz za nulu`,0,`PWM`,0],[`Sredina ima polovicu izlaza`,1,`PWM`,128],[`Izlaz ostaje ograničen`,3,`PWM`,255]]),b=u([l(`tipka`,`Tipkalo pritisnuto`,!0),s(`filtar`,`Vrijeme uklanjanja titranja · ms`,30)],[{vrijeme:0,tipka:!1},{vrijeme:100,tipka:!0},{vrijeme:106,tipka:!1},{vrijeme:110,tipka:!0},{vrijeme:300,tipka:!1},{vrijeme:450,tipka:!0}],`function korak(u, s) {
  const brid = u.tipka && !s.prije;
  const prihvat = brid && (s.zadnji === undefined || u.vrijeme - s.zadnji >= u.filtar);
  if (prihvat) {
    s.razmak = s.zadnji === undefined ? null : u.vrijeme-s.zadnji;
    s.zadnji = u.vrijeme; s.broj = (s.broj || 0) + 1;
  }
  s.prije = u.tipka;
  return { brid, prihvat, broj: s.broj || 0, razmak_ms: s.razmak ?? null };
}`,[[`Prvi brid prihvaćen`,1,`broj`,1],[`Titranje isključeno`,3,`broj`,1],[`Razmak prihvaćenih bridova`,5,`razmak_ms`,350]]),x=u([c(`oznaka`,`Oznaka`,`A`,[`A`,`B`,`?`,`bez očitanja`]),s(`vrijedi`,`Oznaka vrijedi do · ms`,4e3),s(`trajanje`,`Otključavanje · ms`,800)],[{vrijeme:100,oznaka:`A`},{vrijeme:1100,oznaka:`bez očitanja`},{vrijeme:1200,oznaka:`?`},{vrijeme:5100,oznaka:`A`}],`function korak(u, s) {
  let odluka = "bez očitanja";
  if (u.oznaka !== "bez očitanja") {
    odluka = u.oznaka !== "A" ? "odbijeno" : u.vrijeme > u.vrijedi ? "isteklo" : "dopušteno";
    if (odluka === "dopušteno") s.do = u.vrijeme + u.trajanje;
  }
  const otvoreno = u.vrijeme < (s.do || 0);
  return { odluka, otvoreno, servo_stupnjevi: otvoreno ? 90 : 0 };
}`,[[`Dopuštena oznaka otvara`,0,`otvoreno`,!0],[`Automatsko zaključavanje`,1,`otvoreno`,!1],[`Istekla dozvola`,3,`odluka`,`isteklo`]]),S=u([c(`uloga`,`Ogledna uloga`,`čitatelj`,[`anoniman`,`čitatelj`,`upravitelj`]),c(`radnja`,`Zahtjev`,`očitaj`,[`očitaj`,`uključi`,`isključi`]),l(`povjerenje`,`Model potvrđuje certifikat`,!0)],[{uloga:`čitatelj`,radnja:`očitaj`},{uloga:`čitatelj`,radnja:`uključi`},{uloga:`upravitelj`,radnja:`uključi`,povjerenje:!1},{uloga:`anoniman`,radnja:`očitaj`},{uloga:`upravitelj`,radnja:`uključi`}],`function korak(u, s) {
  const dozvola = u.povjerenje && (u.uloga === "upravitelj" ||
    u.uloga === "čitatelj" && u.radnja === "očitaj");
  if (dozvola && u.radnja !== "očitaj") s.relej = u.radnja === "uključi";
  return { odluka: dozvola ? "dopušteno" : "odbijeno", relej: Boolean(s.relej) };
}`,[[`Čitanje dopušteno`,0,`odluka`,`dopušteno`],[`Naredba čitatelja odbijena`,1,`odluka`,`odbijeno`],[`Nepouzdana veza odbijena`,2,`odluka`,`odbijeno`],[`Bez identiteta odbijeno`,3,`odluka`,`odbijeno`],[`Upravitelj može upravljati`,4,`relej`,!0]]),C=u([c(`prostor`,`Prostor`,`učionica`,[`učionica`,`skladište`]),s(`lux`,`Osvijetljenost · lx`,195),l(`prisutan`,`Prisutan korisnik`,!0),c(`nacin`,`Način`,`AUTO`,[`AUTO`,`UKLJ`,`ISKLJ`]),s(`prag`,`Prag · lx`,200),s(`histereza`,`Histereza · lx`,0)],[{lux:240},{lux:180},{lux:199},{lux:201},{lux:198},{lux:202},{lux:225},{lux:100,prisutan:!1},{lux:300,nacin:`UKLJ`}],`function korak(u, s) {
  const prije = Boolean(s.relej);
  const prag = prije ? u.prag + u.histereza : u.prag - u.histereza;
  s.relej = u.nacin === "UKLJ" || u.nacin === "AUTO" && u.prisutan && u.lux < prag;
  if (s.relej !== prije) { s.promjene = (s.promjene || 0) + 1; s.odaziv = u.vrijeme; }
  return { prostor: u.prostor, relej: s.relej, promjene: s.promjene || 0, posljednjaPromjena_ms: s.odaziv ?? null };
}`,[[`Tamna prostorija s prisutnošću`,1,`relej`,!0],[`Odlazak gasi izlaz`,7,`relej`,!1],[`Ručna naredba djeluje`,8,`relej`,!0]]),w={Z1:p,Z2:m,Z3:h,Z4:g,Z5:_,Z6:v,U1:y,U2:b,U3:x,U4:S,U5:S,U6:{...S,source:S.source.replace(`u.povjerenje &&`,`/* Usporedi s uvjetom povjerenja u certifikat. */ true &&`)},U7:C,U8:C,U9:C},T=`self.onmessage=({data})=>{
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
};`;function E(e,t){return e.probes.map(([e,n,r,i])=>{let a=r.split(`.`).reduce((e,t)=>e?.[t],t[n]?.output);return{label:e,pass:a===i,actual:JSON.stringify(a)??`—`,expected:JSON.stringify(i)}})}function D(e,n){if(!t[e].some(e=>e.id===n))throw Error(`Vježba ne pripada odabranoj putanji.`);let i=w[n];return{format:1,path:e,unit:n,source:i?.source??``,model:i?``:r,api:i?``:o(n),orm:i?``:a,request:{metoda:`POST`,putanja:`/mjerenja`,tekst:JSON.stringify({uredaj:`P1`,vrijednost:24.5,jedinica:`°C`,vrijeme:1e3},null,2)},inputs:i?{...d(i),vrijeme:1e3}:{},frames:[],baseline:[],logs:[],evidence:[],checks:[],note:``}}function O(e){let t=``;for(let n of e.bytes??[])t+=String.fromCharCode(n);return JSON.stringify({...e,bytes:t?btoa(t):void 0},null,2)}function k(e,t,r){if(e.length>8e6)throw Error(`Datoteka je prevelika za učenički pokus.`);let i=JSON.parse(e),a=i?.format===`labos-putanje4`&&i.version===1?i.work:i,o=D(t,r);if(a.format!==1||a.path!==t||a.unit!==r||!n.has(r))throw Error(`Odaberi izvoz upravo ove vježbe i putanje.`);for(let e of[`model`,`api`,`orm`,`source`,`note`]){if(typeof a[e]!=`string`||a[e].length>15e4)throw Error(`Oštećen izvor ili bilješka.`);o[e]=a[e]}if(a.bytes){let e=atob(a.bytes);if(e.length>1048576||!e.startsWith(`SQLite format 3\0`))throw Error(`Nevaljana baza SQLite.`);o.bytes=Uint8Array.from(e,e=>e.charCodeAt(0))}if(!a.request||![`GET`,`POST`,`PUT`,`DELETE`].includes(a.request.metoda)||typeof a.request.putanja!=`string`||typeof a.request.tekst!=`string`)throw Error(`Oštećen zapis HTTP zahtjeva.`);if(o.request=a.request,!a.inputs||typeof a.inputs!=`object`||Array.isArray(a.inputs))throw Error(`Oštećen zapis ulaza.`);for(let e of Object.keys(o.inputs))typeof a.inputs[e]==typeof o.inputs[e]&&(o.inputs[e]=a.inputs[e]);for(let e of[`frames`,`baseline`]){if(!Array.isArray(a[e])||a[e].length>200||!a[e].every(e=>e&&e.input&&e.output&&typeof e.input==`object`&&typeof e.output==`object`))throw Error(`Oštećen trag pokusa.`);o[e]=a[e]}if(!Array.isArray(a.logs)||a.logs.length>100||!a.logs.every(e=>e?.request&&typeof e.request.metoda==`string`&&e.response&&Number.isInteger(e.response.status)))throw Error(`Oštećen HTTP dnevnik.`);if(o.logs=a.logs,a.evidence!==void 0&&(!Array.isArray(a.evidence)||a.evidence.length>16||!a.evidence.every(e=>typeof e==`string`&&e.length<=18e3)))throw Error(`Oštećen zapis sheme baze.`);return o.evidence=a.evidence??[],o}var A;function j(){return A??=new Promise((e,t)=>{let n=indexedDB.open(`labos-putanje-4:`+location.pathname.replace(/index\.html$/,``),1);n.onupgradeneeded=()=>n.result.createObjectStore(`rad`),n.onerror=()=>{A=void 0,t(n.error)},n.onsuccess=()=>{let t=n.result;t.onversionchange=()=>{t.close(),A=void 0},e(t)}})}async function M(e,t,n=`osobni`){let r=await j();return new Promise((i,a)=>{let o=r.transaction(`rad`).objectStore(`rad`).get(n+`/`+e+`/`+t);o.onsuccess=()=>i(o.result??{revision:0,draft:D(e,t)}),o.onerror=()=>a(o.error)})}async function N(e,t,n=`osobni`){let r=await j();return new Promise((i,a)=>{let o=r.transaction(`rad`,`readwrite`),s=o.objectStore(`rad`),c=n+`/`+e.path+`/`+e.unit,l=s.get(c),u=!1;l.onsuccess=()=>{(l.result?.revision??0)===t?s.put({revision:t+1,draft:e},c):(u=!0,o.abort())},o.oncomplete=()=>i(t+1),o.onabort=()=>a(u?Error(`Druga je kartica spremila noviju reviziju. Izvezi svoj rad ili učitaj spremljenu reviziju.`):o.error??Error(`Spremanje je prekinuto.`))})}function P(e,t){let n=JSON.parse(O(e));return n.checks=[],{format:`labos-putanje4`,version:1,id:t,target:`postaja4`,work:n}}function F(e){let{path:n,unit:r}=e.work;if(n!==`iot2`&&n!==`us2`||typeof r!=`string`||!t[n].some(e=>e.id===r))throw Error(`Nepoznata putanja ili vježba školske snimke.`);return k(JSON.stringify(e.work),n,r)}function I(e){let t=e;if(!t||t.format!==`labos-putanje4`||t.version!==1||typeof t.id!=`string`||!t.id||t.target!==`postaja4`||!t.work)throw Error(`Nevaljana školska snimka putanje.`);return F(t),t}function L(e){return e===`iot2`||e===`us2`}var R=e({database:`labos-putanje4-skola`,session:`labos-putanje4-dodjela`,parse:I,matches:(e,t,n)=>n===`postaja4`&&e.work.path===t.work.path&&e.work.unit===t.work.unit});export{r as _,F as a,O as c,d,E as f,i as g,f as h,R as i,M as l,w as m,L as n,D as o,T as p,I as r,k as s,P as t,N as u};