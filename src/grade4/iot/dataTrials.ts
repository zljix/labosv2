import {line, type Row, type WorkshopId} from './definitions';
import {StudyDatabase, activeModel, zoneModel, bookApi, measures, request, type Execute} from './database';
import {modelSource} from '../web-source';

export async function runData(id:WorkshopId, source:string, seed:number, execute:Execute):Promise<Row[]> {
  const db=new StudyDatabase(execute);
  const known=seed%2===0?'P1':'P2',other=known==='P1'?'P2':'P1';
  const data=measures.map(r=>({...r,id:r.id+seed*3,vrijednost:r.vrijednost+seed/4}));
  const ids=data.filter(r=>r.uredaj===known).map(r=>r.id);
  if(id==='I14.3')return openHandover(await createHandover(source,seed,execute),seed,execute);
  await db.seed(data);
  const before=await db.rows();
  const labels=(rows:{id:number}[])=>rows.map(r=>r.id);
  const student=(prefix:string, input:unknown={})=>db.orm(prefix+'\n'+source,input);
  if(id==='I2.4') {
    await db.orm('await uredaji.delete(ulaz.id).catch(()=>{});',{id:known});
    const oldIds=labels((await db.rows()).filter(m=>m.uredaj===known));
    db.model=activeModel;await db.action('migrate');
    await student('',{id:known});
    const active:string[]=await db.orm('return (await uredaji.find({where:{aktivan:true},order:{id:"ASC"}})).map(u=>u.id);');
    const history=await db.rows();
    return [line('Aktivni uređaji nakon pokušaja',known,active.length,1,1),line('Popis aktivnih uređaja','aktivan = true',active,[other],1),
      line('Povijest povučenog uređaja',known,labels(history.filter(m=>m.uredaj===known)),ids,2),line('Kontrola drugoga uređaja',other,history.filter(m=>m.uredaj===other),before.filter(m=>m.uredaj===other),2),
      line('Brisanje uz strane ključeve','ID prije povlačenja',oldIds,ids,2)];
  }
  if(id==='I3.5') {
    for(const t of [60000,60000,80000])await db.orm('return await mjerenja.save({uredaj:{id:ulaz.id},vrijednost:22,jedinica:"°C",vrijeme:ulaz.t});',{id:known,t});
    // Put the tie on the boundary even when the chosen node originally had a single reading.
    if(seed%2===1)await db.orm('await mjerenja.save({uredaj:{id:ulaz},vrijednost:19,jedinica:"°C",vrijeme:60000});',known);
    const sorted=(await db.rows()).filter(m=>m.uredaj===known).sort((a,b)=>a.vrijeme-b.vrijeme||a.id-b.id);
    let cursor={id:0,vrijeme:-1}; const pages:number[][]=[],seen:number[]=[];
    for(let i=0;i<sorted.length+1;i++) {
      const page=await student('const svi = (await mjerenja.find({where:{uredaj:{id:ulaz.id}},order:{vrijeme:"ASC",id:"ASC"}}));\nconst zadnji=ulaz.zadnji;',{id:known,zadnji:cursor});
      if(!Array.isArray(page)||page.length>2)throw Error('Stranica mora biti niz od najviše dva retka.');
      pages.push(labels(page)); if(!page.length)break;
      seen.push(...labels(page));cursor={id:page.at(-1).id,vrijeme:page.at(-1).vrijeme};
    }
    const missing=labels(sorted).filter(v=>!seen.includes(v));
    return [line('Broj preskočenih ID-eva',known,missing.length,0,1),line('Obilazak po stranicama',known,seen,labels(sorted),1),
      line('Završna stranica',cursor,pages.at(-1),[],2),line('Preskočeni / dvostruki ID-evi','usporedba s potpunim upitom',[missing,seen.filter((v,i)=>seen.indexOf(v)!==i)],[[],[]],2),
      ...pages.map((p,i)=>line('Stranica '+(i+1),'po dva zapisa',p))];
  }
  if(id==='I4.3') {
    // Migrate a copy. The old report uses both the device and the original time window.
    const copy=db.copy(),from=0,to=4000000;
    const oldQuery='return (await mjerenja.find({where:{uredaj:{id:ulaz}},order:{id:"ASC"}})).filter(r=>r.vrijeme>=0 && r.vrijeme<4000000).map(r=>r.id);';
    const old=await copy.orm(oldQuery,known);
    const schema='return (await baza.query("PRAGMA table_info(uredaji)")).map(c=>c.name);';
    const oldColumns=await copy.orm(schema);
    copy.model=zoneModel;await copy.action('migrate');
    const newColumns=await copy.orm(schema);
    const zone=seed?'Jug':'Sjever';
    await copy.orm(source,{karta:[[known,zone]]});
    const byZone=await copy.orm('return (await mjerenja.find({relations:{uredaj:true},where:{uredaj:{zona:ulaz}},order:{id:"ASC"}})).map(r=>r.id);',zone);
    const after=await copy.orm(oldQuery,known);
    const unk=await copy.orm('return (await uredaji.findOneByOrFail({id:ulaz})).zona;',other);
    return [line('Retci zonskog filtra',zone,byZone.length,ids.length,2),line('Stari upit prije migracije',[known,from,to],old),
      line('Stari upit nakon otvaranja kopije',[known,from,to],after,old,1),line('ID-evi po zoni',zone,byZone,ids,2),
      line('Nepopisani uređaj',other,unk,'nepoznato',2),line('Izvorna baza · ID i veza','prije / poslije',await db.rows(),before,1),
      line('Stupci uređaja u kopiji',oldColumns,newColumns,[...oldColumns,'zona'],1),
      line('Sačuvane veze nakon migracije','ID mjerenja / uređaj',(await copy.rows()).map(m=>[m.id,m.uredaj]),before.map(m=>[m.id,m.uredaj]),1)];
  }
  if(id==='I5.4') {
    const chosen=[before[0],before[1]];
    const final=chosen.map(r=>r.vrijednost+1);
    const correction=`async function ispravci(manager) {
  const rep = manager.getRepository("Mjerenje");
  await rep.update(ulaz.ids[0],{vrijednost:ulaz.v[0]});
  if(ulaz.prekid) throw Error("prekid");
  await rep.update(ulaz.ids[1],{vrijednost:ulaz.v[1]});
}
try { await (async()=>{\n`+source+'\n})(); } catch(e) { if(e.message!=="prekid") throw e; }';
    const samples=[];
    for(const prekid of [true,false]){
      const copy=db.copy();await copy.orm(correction,{ids:labels(chosen),v:final,prekid});
      samples.push((await copy.rows()).filter(r=>labels(chosen).includes(r.id)).map(r=>r.vrijednost));
    }
    const original=chosen.map(r=>r.vrijednost);
    return [line('Promijenjeni retci poslije prekida',labels(chosen),samples[0].filter((v,i)=>v!==original[i]).length,0,1),
      line('Nakon ponovnog otvaranja · prekid',original,samples[0],original,1),line('Nakon potpunog prolaza',labels(chosen),samples[1],final,2)];
  }
  if(id==='I6.3') {
    const test=db.copy();await test.orm('await mjerenja.update(ulaz,{vrijednost:12});',data[0].id);
    const dest=await student('');if(!['pokusno','radno'].includes(dest))throw Error('Odredište treba biti pokusno ili radno.');
    const chosen=dest==='radno'?db:test,body=sample(known,22+seed);
    const post=await request(chosen,'POST','/api/mjerenja',body);
    const stored=await request(chosen,'GET','/api/mjerenja/'+post.tijelo?.id);
    const invalid=await request(chosen,'POST','/api/mjerenja','{"vrijednost":');
    const changes=[(await test.rows()).length-before.length,(await db.rows()).length-before.length];
    return [line('Okruženje s novim uzorkom',known,dest,'radno',1),line('Neovisan GET u izabranom okruženju',post.location,[stored.status,stored.tijelo?.vrijednost],[200,body.vrijednost],1),
      line('Nevaljan JSON',dest,invalid.status,400,2),line('Novi retci · pokusno / radno','obje baze',changes,[0,1],2)];
  }
  if(id==='I7.5') {
    const target=data[0].id;
    const api='return async (z,baza)=>{ const rep=baza.getRepository("Mjerenje"); const m=await rep.findOneByOrFail({id:'+target+'}); const aktualno=Number(m.biljeska)||1; if(z.metoda==="GET")return {status:200,tijelo:{inačica:aktualno,v:m.vrijednost}}; const {v}=JSON.parse(z.tekst); const poslano=Number(JSON.parse(z.headers["If-Match"])); function smijeUpisati(poslano,aktualno){\n'+source+'\n} if(!smijeUpisati(poslano,aktualno))return {status:412}; await rep.update(m.id,{vrijednost:v,biljeska:String(aktualno+1)});return {status:200};}';
    const get=async()=> (await request(db,'GET','/mjerenja/'+target,undefined,api)).tijelo;
    const a=await get(),b=await get(),va=31+seed,vb=34+seed;
    const put=(poslano:number,v:number)=>request(db,'PUT','/mjerenja/'+target,{v},api,'application/json',{'If-Match':JSON.stringify(String(poslano))});
    await put(a.inačica,va);
    const stale=await put(b.inačica,vb),mid=await get(),retry=await put(mid.inačica,vb),end=await get();
    return [line('Prvi PUT drugog klijenta','If-Match '+b.inačica,stale.status,412,1),
      line('Vrijednost i inačica nakon pokušaja',target,[mid.v,mid.inačica],[va,2],1),
      line('Osvježavanje i novi PUT','If-Match '+mid.inačica,[retry.status,end.v,end.inačica],[200,vb,3],2)];
  }
  if(id==='I8.5') {
    const jobs=[['Ispravna',bookApi],['Isključen rub',bookApi.replace('u.vrijednost > (j','u.vrijednost >= (j')],['Broj kao tekst',bookApi.replace('vrijednost:m.vrijednost','vrijednost:String(m.vrijednost)')]];
    const checks:Row[]=[];
    for(const [name,api] of jobs) {
      const copy=db.copy();
      const p=sample(known,21+seed),url='/api/mjerenja';
      const mid=await request(copy,'POST',url,p,api),bound=await request(copy,'POST',url,{...p,vrijednost:85,vrijeme:'2028-10-12T10:01:00Z'},api);
      const accepted=await student('const {sredina,granica}=ulaz;',{sredina:mid,granica:bound});
      checks.push(line(name,'sredina '+mid.status+' ('+typeof mid.tijelo?.vrijednost+'), rub '+bound.status,accepted===true?'prolazi':'pada',name==='Ispravna'?'prolazi':'pada',name==='Broj kao tekst'?2:1));
    }
    return [line('Neispravne usluge koje prolaze','dva namjerna odstupanja',checks.slice(1).filter(r=>r.value==='prolazi').length,0,1),...checks];
  }
  if(id==='I9.4') {
    const p=1000+seed*3;
    const api='return async (z,baza)=>{ const {uredaj,jedinica,vrijednost}=JSON.parse(z.tekst); function hPa(vrijednost,jedinica){\n'+source+'\n} const v=hPa(vrijednost,jedinica); if(!Number.isFinite(v))return {status:400}; const r=await baza.getRepository("Mjerenje").save({uredaj:{id:uredaj},vrijednost:v,jedinica:"hPa",vrijeme:1});return {status:201,tijelo:{id:r.id}};}';
    const add=(dev:string,value:number,unit:string)=>request(db,'POST','/tlak',{uredaj:dev,vrijednost:value,jedinica:unit},api);
    const a=await add(known,p*100,'Pa'),b=await add(other,p,'hPa'),bad=await add(other,40,'psi');
    const all=await db.rows(),va=all.find(r=>r.id===a.tijelo?.id),vb=all.find(r=>r.id===b.tijelo?.id);
    const old=await request(db,'GET','/api/temperatura/'+data[2].id);
    return [line('Prvi zapis (hPa)',p*100+' Pa',va?.vrijednost,p,1),line('Oba senzora u hPa',[known,other],[va?.uredaj,va?.vrijednost,vb?.uredaj,vb?.vrijednost],[known,p,other,p],1),
      line('Neprihvatljiva jedinica · status i novi retci','psi',[bad.status,all.length-before.length],[400,2],2),
      line('Raniji temperaturni resurs',data[2].id,[old.status,old.tijelo?.vrijednost],[200,data[2].vrijednost],2)];
  }
  if(id==='I9.5'){
    const rows:Row[]=[];
    for(const r of [data[0],data[2]]){
      for(const verzija of [1,2]){
        const dto=await student('const verzija=ulaz.verzija; const redak=await mjerenja.findOneByOrFail({id:ulaz.id});',{id:r.id,verzija});
        const read=verzija===1?dto?.vrijednost:dto?.vrijednost?.broj;
        const good=typeof read==='number' && read===r.vrijednost && dto.id===r.id && (verzija===1||dto.vrijednost.jedinica===r.jedinica);
        rows.push(line('Klijent v'+verzija+' · ID '+r.id,dto,good?read:'pogrešan oblik',r.vrijednost,verzija as 1|2));
      }
    }
    return [line('Klijenti koji čitaju prvi zapis',data[0].id,rows.slice(0,2).filter(r=>r.pass).length,2,1),...rows];
  }
  if(id==='I10.3'){
    const sequence=await student('');
    if(!Array.isArray(sequence)||sequence.length!==2||!sequence.includes('potvrdi')||!sequence.includes('spremi'))throw Error('Navedi oba koraka jednom.');
    const rows:Row[]=[];
    for(const stop of ['nakon potvrde','prije pohrane','uredno']){
      const copy=db.copy();let ack:number|null=null,saved:number|null=null;
      const tentative=Math.max(...before.map(r=>r.id))+1;
      for(const step of sequence){
        if(step==='spremi'){if(stop==='prije pohrane')break;saved=(await request(copy,'POST','/api/mjerenja',sample(known,22+seed))).tijelo.id;}
        else {ack=saved??tentative;if(stop==='nakon potvrde')break;}
      }
      const read=ack===null?null:(await request(copy,'GET','/api/mjerenja/'+ack)).status;
      rows.push(line(stop,'koraci '+sequence.join(' → '),[ack,read],stop==='prije pohrane'?[null,null]:[tentative,200],stop==='prije pohrane'?2:1));
    }
    return [line('Potvrđeni, a nedostupni ID-evi','prekid odmah nakon potvrde',rows[0].pass?0:1,0,1),...rows];
  }
  if(id==='I11.4'){
    const ms=Date.parse(seed?'2028-10-12T23:55:00Z':'2028-10-12T08:12:00Z')+seed*1000;
    const saved=await db.orm('return await mjerenja.save({uredaj:{id:"P1"},vrijednost:21,jedinica:"°C",vrijeme:ulaz});',ms);
    const body='function dto(ms){\n'+source+'\n}\nconst r=await mjerenja.findOneByOrFail({id:ulaz.id});return ulaz.popis?[dto(r.vrijeme)]:dto(r.vrijeme);';
    const stamp=await db.orm(body,{id:saved.id,popis:false}),list=await db.orm(body,{id:saved.id,popis:true});
    const interpret=(s:string,offset:number)=> /(?:Z|[+-]\d\d:\d\d)$/.test(s)?Date.parse(s):Date.parse(s+'Z')-offset*3600000;
    const times=[interpret(stamp,1),interpret(stamp,2)];
    return [line('Razlika dvaju klijenata (s)',stamp,Math.abs(times[0]-times[1])/1000,0,1),
      line('Rekonstruirane milisekunde','UTC+1 / UTC+2',times,[ms,ms],1),line('Objekt i popis u UTC-u','oblik i isti trenutak',[stamp,list],[new Date(ms).toISOString(),[new Date(ms).toISOString()]],2),
      ...times.map((t,i)=>line('Lokalni prikaz · UTC+'+(i+1),t,new Date(t+3600000*(i+1)).toISOString().slice(0,19)))];
  }
  if(id==='I12.4'){
    const limit=Math.max(...before.map(r=>r.id));
    const query=(cut:number|null)=>student('const granica=ulaz.granica;const retci=(await mjerenja.find({where:{uredaj:{id:ulaz.id}},order:{vrijeme:"ASC",id:"ASC"}})).filter(r=>r.vrijeme>=0 && r.vrijeme<4000000);',{id:known,granica:cut});
    const pre=labels(await query(limit));
    const late=await db.orm('return await mjerenja.save({uredaj:{id:ulaz},vrijednost:22,jedinica:"°C",vrijeme:30000});',known);
    const repeated=labels(await query(limit)),current=labels(await query(null));
    return [line('Naknadni retci u zaključenu izvještaju',limit,repeated.filter(id=>!pre.includes(id)).length,0,1),
      line('Izvorni popis',known,pre),line('Ponovljeni zaključeni popis',limit,repeated,pre,1),
      line('Aktualni popis',known,current,[...(await db.rows())].filter(r=>r.uredaj===known).sort((a,b)=>a.vrijeme-b.vrijeme||a.id-b.id).map(r=>r.id),2),line('Naknadni ID',known,late.id)];
  }
  if(id==='I13.4'){
    const rows:Row[]=[];
    for(const reverse of [false,true]){
      const copy=db.copy(),a=sample(known,27+seed),b={...sample(other,30+seed),vrijeme:'2028-10-12T10:01:00Z'},bad={...a,vrijednost:110};
      const items=reverse?[bad,b,a]:[a,bad,b];
      const result=await copy.orm(`const paket=ulaz, ishodi=[];
async function obradi(indeks,stavka) {
  if(!Number.isFinite(stavka.vrijednost)||stavka.vrijednost < -40||stavka.vrijednost > 85)return {indeks,greska:"izvan raspona"};
  const r=await mjerenja.save({uredaj:{id:stavka.uredajId},vrijednost:stavka.vrijednost,jedinica:"°C",vrijeme:Date.parse(stavka.vrijeme)-Date.parse("2028-10-12T08:00:00Z")});
  return {indeks,id:r.id};
}
`+source+'\nreturn ishodi;',items);
      const final=(await copy.rows()).filter(m=>!before.some(r=>r.id===m.id));
      const valid=Array.isArray(result)&&result.length===items.length&&result.every((r,i)=>{
        const m=final.find(x=>x.id===r.id);return r.indeks===i&&(items[i].vrijednost>85?!!r.greska&&!r.id:!!m&&m.vrijednost===items[i].vrijednost&&m.uredaj===items[i].uredajId);
      });
      rows.push(line(reverse?'Novi poredak · broj':'Broj trajnih stavki',items.map(v=>v.vrijednost),final.length,2,1),
        line('Indeksi povezani s odlukom i trajnim ID-em',result,valid?'da':'ne','da',2));
    }
    return rows;
  }
  throw Error('Nepoznata podatkovna vježba.');
}
function handoverInputs(seed:number) {
  const known=seed%2===0?'P1':'P2',other=known==='P1'?'P2':'P1';
  const data=measures.map(r=>({...r,id:r.id+seed*3,vrijednost:r.vrijednost+seed/4}));
  const template=[sample(known,29,'vlagaTla'),sample(other,19.25+seed),sample(known,110,'vlagaTla')]
    .map(r=>({...r,vrijeme:'2028-10-12T09:12:00Z'}));
  return {program:bookApi,shema:modelSource,pocetak:data,zahtjevi:template};
}
export async function createHandover(source:string,seed:number,execute:Execute) {
  return new StudyDatabase(execute).orm('const {program,shema,pocetak,zahtjevi}=ulaz;\n'+source,handoverInputs(seed));
}
export async function openHandover(packet:any,seed:number,execute:Execute):Promise<Row[]> {
  const {pocetak:data,zahtjevi:template}=handoverInputs(seed);
  if(!packet || typeof packet!=='object')throw Error('Vrati objekt za primopredaju.');
  if(typeof packet.shema!=='string'||!Array.isArray(packet.pocetak)||!Array.isArray(packet.zahtjevi)||typeof packet.program!=='string')
    return [line('Pročitani prihvaćeni ID-evi','nova prazna sesija',0,2,1),line('Dostavljene sastavnice','program / shema / početak / zahtjevi',Object.keys(packet).join(', '),'cijeli paket',2)];
  const next=new StudyDatabase(execute);next.model=packet.shema;
  await next.seed(packet.pocetak);const initial=await next.rows(),posted:number[]=[],log:Row[]=[];
  for(const [i,p] of packet.zahtjevi.slice(0,8).entries()) {
    const r=await request(next,'POST','/api/mjerenja',p,packet.program);
    log.push(line('Zahtjev '+(i+1),p,[r.status,r.tijelo?.id??'—'],undefined));
    if(r.status===201)posted.push(r.tijelo?.id);
    if(i===2)log.push(line('Odbijanje čuva broj redaka',p.vrijednost,[r.status,(await next.rows()).length-initial.length],[400,2],2));
  }
  const extra=sample('Nepoznati-'+seed,18+seed);
  const countBeforeExtra=(await next.rows()).length;
  const unexpected=await request(next,'POST','/api/mjerenja',extra,packet.program);
  const extraDelta=(await next.rows()).length-countBeforeExtra;
  log.push(line('Novi uređaj izvan primopredaje',extra.uredajId,[unexpected.status,extraDelta],[400,0],2));
  const recovered=[];
  for(const key of posted)recovered.push((await request(next,'GET','/api/mjerenja/'+key,undefined,packet.program)).tijelo);
  const normalized=(r:any)=>[r?.uredajId,r?.vrijednost,r?.vrijeme,r?.jedinica];
  return [line('Pročitani prihvaćeni ID-evi','drugi klijent',recovered.filter(x=>x?.id).length,2,1),
    ...recovered.map((r,i)=>line('GET nakon otvaranja',posted[i],normalized(r),normalized(template[i]),1)),...log,
    line('Očuvana početna povijest',initial.map(r=>r.id),(await next.rows()).filter(r=>initial.some(x=>x.id===r.id && JSON.stringify(x)===JSON.stringify(r))).length,data.length,2),
    line('Starost prvog uzorka u 09:14 (s)','alarm ispod 30 %',(Date.parse('2028-10-12T09:14:00Z')-Date.parse(recovered[0]?.vrijeme))/1000,120,2)];
}
export function sample(device:string,value:number,kind='temperatura') {
  return {uredajId:device,velicina:kind,jedinica:kind==='vlagaTla'?'%':'°C',vrijednost:value,vrijeme:'2028-10-12T10:00:00Z'};
}
