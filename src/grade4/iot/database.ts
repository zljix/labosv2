import {modelSource} from '../web-source';
import fixtures from './fixtures.json';

export type Bytes = Uint8Array | string;
export type Execute = (job: Record<string,unknown>) => Promise<{bytes:Bytes; response?:{status:number;tijelo?:any;location?:string}}>;
export const epoch = Date.parse('2028-10-12T08:00:00Z');
export const measures = fixtures.seed.map(r => ({...r,vrijeme:Date.parse(r.vrijeme)-epoch}));
const repos = 'const uredaji = baza.getRepository("Uredaj");\nconst mjerenja = baza.getRepository("Mjerenje");\n';
export const zoneModel = modelSource.replace('naziv!: string;', 'naziv!: string;\n  zona!: string;').replace('naziv: { type: String }','naziv: { type: String }, zona: { type: String, default: "nepoznato" }');
export const activeModel = modelSource.replace('naziv!: string;', 'naziv!: string;\n  aktivan!: boolean;').replace('naziv: { type: String }','naziv: { type: String }, aktivan: { type: Boolean, default: true }');

export class StudyDatabase {
  bytes?: Bytes;
  model = modelSource;
  constructor(readonly execute: Execute) {}
  copy() {
    const db=new StudyDatabase(this.execute);
    db.bytes=this.bytes; db.model=this.model;
    return db;
  }
  async action(mode:string, orm='', api='', request?:object) {
    const result=await this.execute({mode,model:this.model,orm,api,request,bytes:this.bytes});
    this.bytes=result.bytes;
    return result.response;
  }
  async orm(source:string, input:unknown={}) {
    const body = 'const ulaz = '+JSON.stringify(input)+';\n'+repos+source;
    return (await this.action('orm',body))?.tijelo;
  }
  async seed(rows: typeof measures = measures) {
    await this.orm(`await uredaji.update("P2",{naziv:"Gredica"});
for (const r of ulaz) {
  await mjerenja.save({id:r.id, uredaj:{id:r.uredaj}, vrijednost:r.vrijednost, jedinica:r.jedinica, vrijeme:r.vrijeme});
}
return await mjerenja.count();`,rows);
  }
  async rows():Promise<{id:number;uredaj:string;vrijeme:number;vrijednost:number;jedinica:string}[]> {
    return this.orm(`const r = await mjerenja.find({relations:{uredaj:true},order:{id:"ASC"}});
return r.map(m => ({id:m.id, uredaj:m.uredaj.id, vrijeme:m.vrijeme, vrijednost:m.vrijednost, jedinica:m.jedinica}));`);
  }
}

// Book contracts use a UTC timestamp and a half-open filter. The original WebLab routes retain their own contract.
export const bookApi = `return async function obradi(zahtjev, baza) {
  const adresa = new URL(zahtjev.putanja, "https://plastenik.test");
  const [api, ruta, kljuc, visak] = adresa.pathname.split("/").filter(Boolean);
  const uredaji = baza.getRepository("Uredaj");
  const mjerenja = baza.getRepository("Mjerenje");
  const epoha = Date.parse("2028-10-12T08:00:00Z");
  const opca = ruta === "mjerenja", vrsta = ruta === "vlaga" ? "vlagaTla" : "temperatura";
  const tip = m => m.jedinica === "%" ? "vlagaTla" : "temperatura";
  const vrijeme = ms => new Date(epoha + ms).toISOString().replace(".000Z","Z");
  const utc = s => typeof s === "string" && /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z$/.test(s) &&
    Number.isFinite(Date.parse(s)) && vrijeme(Date.parse(s)-epoha) === s;
  const dto = m => ({id:m.id, uredajId:m.uredaj.id, velicina:tip(m), jedinica:m.jedinica, vrijednost:m.vrijednost, vrijeme:vrijeme(m.vrijeme)});
  const greska = (status, tekst) => ({status,tijelo:{greska:tekst}});
  if (api !== "api" || visak || !["temperatura","vlaga","mjerenja","uredaji"].includes(ruta)) return greska(404,"Nepoznata ruta.");
  const retci = await mjerenja.find({relations:{uredaj:true},order:{vrijeme:"ASC",id:"ASC"}});
  if (ruta === "uredaji" && zahtjev.metoda === "GET") {
    const u = await uredaji.findOneBy({id:kljuc});
    return u ? {status:200,tijelo:{id:u.id,naziv:u.naziv,mjerenja:retci.filter(m=>m.uredaj.id===u.id).map(dto)}} : greska(404,"Nepoznat uređaj.");
  }
  const skup = retci.filter(m => opca || tip(m) === vrsta), zapis = skup.find(m=>m.id === Number(kljuc));
  if (kljuc && !zapis) return greska(404,"Mjerenje ne postoji na ovoj ruti.");
  if (zahtjev.metoda === "GET") {
    if (kljuc) return {status:200,tijelo:dto(zapis)};
    const f=adresa.searchParams, od=f.get("od"), doMs=f.get("do");
    if ((od && !utc(od)) || (doMs && !utc(doMs)) || (od && doMs && od >= doMs)) return greska(400,"Nevaljan UTC raspon.");
    return {status:200,tijelo:skup.filter(m=>(!f.has("uredajId")||m.uredaj.id===f.get("uredajId")) &&
      (!f.has("velicina")||tip(m)===f.get("velicina")) && (!od||m.vrijeme>=Date.parse(od)-epoha) &&
      (!doMs||m.vrijeme<Date.parse(doMs)-epoha)).map(dto)};
  }
  if (zahtjev.metoda === "DELETE" && zapis) {await mjerenja.delete(zapis.id);return {status:204};}
  if (!((zahtjev.metoda === "POST" && !kljuc) || (zahtjev.metoda === "PUT" && zapis))) return greska(405,"Provjeri metodu.");
  if (zahtjev.type !== "application/json") return greska(415,"Potreban je application/json.");
  let u; try {u=JSON.parse(zahtjev.tekst);} catch {return greska(400,"Nevaljan JSON.");}
  const keys = opca ? ["uredajId","velicina","jedinica","vrijednost","vrijeme"] : ["uredajId","vrijednost","vrijeme"];
  if (!u || typeof u !== "object" || Array.isArray(u) || Object.keys(u).some(k=>!keys.includes(k))) return greska(400,"Nevaljana polja.");
  const velicina = opca ? u.velicina : vrsta, j = velicina === "vlagaTla" ? "%" : "°C";
  if (!["vlagaTla","temperatura"].includes(velicina) || (opca && u.jedinica !== j) || !utc(u.vrijeme) ||
      !Number.isFinite(u.vrijednost) || typeof u.uredajId !== "string" ||
      u.vrijednost < (j === "%" ? 0 : -40) || u.vrijednost > (j === "%" ? 100 : 85)) return greska(400,"Nevaljan DTO, jedinica, vrijeme ili raspon.");
  const uredaj = await uredaji.findOneBy({id:u.uredajId});
  if (!uredaj) return greska(400,"Nepoznat uređaj.");
  const ms = Date.parse(u.vrijeme)-epoha;
  if (opca && retci.some(m=>m.id!==zapis?.id && m.uredaj.id===uredaj.id && m.jedinica===j && m.vrijeme===ms)) return greska(409,"Duplikat uzorka.");
  const spremljen = await mjerenja.save({...zapis,uredaj,vrijednost:u.vrijednost,jedinica:j,vrijeme:ms});
  return {status:zapis?200:201,location:zapis?adresa.pathname:adresa.pathname+"/"+spremljen.id,tijelo:dto(spremljen)};
}`;

export async function request(db:StudyDatabase, method:string, url:string, body?:unknown, api=bookApi, type='application/json',headers:Record<string,string>={}) {
  const res=await db.action('request','',api,{metoda:method,putanja:url,type,headers,tekst:typeof body==='string'?body:JSON.stringify(body??null)});
  if(!res) throw Error('Usluga nije odgovorila.');
  return res;
}
