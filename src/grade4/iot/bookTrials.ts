import {StudyDatabase,measures,bookApi,request,type Execute} from './database';
import {locationModel} from '../web-source';
import fixtures from './fixtures.json';
import {line,type Row} from './definitions';
import type {BookJob} from './book';

const stamp=(time:string)=>'2028-10-12T'+time+'Z';
const reading=(uredajId:string,vrijednost:number,velicina:string,vrijeme:string)=>({uredajId,vrijednost,velicina,jedinica:velicina==='vlagaTla'?'%':'°C',vrijeme});
const get=(db:StudyDatabase,url:string)=>request(db,'GET',url);
function csvRows(set:string,limit:number,missing:boolean){
  const values=set==='T1'?fixtures.t1:fixtures.t2;
  const rows=values.map((r,i)=>{
    const text=missing&&i===values.length-1?'':r.temperatura_C,valid=text!==''&&+text>=-10&&+text<=limit;
    return {t:r.vrijeme,v:text,valid,device:r.uredaj};
  });
  const valid=rows.filter(r=>r.valid),last=valid.at(-1),max=Math.max(...valid.map(r=>+r.v));
  return [...rows.map(r=>line(r.device+' · '+r.t,r.v===''?'prazno':r.v+' °C',r.valid?'valjano':r.v===''?'izostalo':'izvan granice')),
    line('Maksimum',limit+' °C',Number.isFinite(max)?max+' °C':'—'),line('Kartica za dežurnog','zadnji prihvaćeni redak',last?last.device+' · '+last.t+' · '+last.v+' °C':'—')];
}
function lights(commands:string[],lost:boolean,edge:number,custom:boolean) {
  const state=[false,false],confirmed=[false,false];
  return commands.map((cmd,i)=>{
    let zone=-1,on=false;
    if(cmd.startsWith('dodir ')){
      const [,xs,ys]=cmd.split(/\s+/),x=Number(xs),y=Number(ys);
      const top=y>=70&&y<150,bottom=y>=160&&y<220;
      if((top||bottom)&&x>=40&&x<(top?edge:280)){zone=x<160?0:1;on=top;}
    } else {
      const phrase=cmd.trim().toLocaleLowerCase('hr').replace(/[.!?]$/,'');
      for(const [k,name] of ['ploče','klupa'].entries()){
        if(phrase==='uključi svjetlo kod '+name||phrase==='isključi svjetlo kod '+name){zone=k;on=phrase.startsWith('uključi');}
      }
      if(custom&&phrase==='pripremi ploču za pisanje'){zone=0;on=true;}
    }
    if(zone>=0){state[zone]=on;if(!lost)confirmed[zone]=on;}
    return line('Naredba '+(i+1),cmd,{Ploča:+state[0],Klupe:+state[1],poruka:zone<0?'nema valjane naredbe':lost?'potvrda izostala':'potvrđeno',potvrđeno:confirmed.map(Number)});
  });
}
function soil(set:string,drop:(i:number)=>boolean,fresh:number,threshold:number) {
  const samples=fixtures.soil.filter(s=>s.skup===set),history:{id:number;t:number;v:number}[]=[];
  return samples.flatMap((s,i)=>{
    const t=Date.parse(s.vrijeme),v=Math.max(0,Math.min(100,(+s.suho-(+s.sirovo))*100/(+s.suho-(+s.mokro))));
    if(!drop(i))history.push({id:history.length+1,t,v});
    const last=history.at(-1),age=last?(t-last.t)/1000:null;
    return [line(s.uredajId+' · '+s.vrijeme,s.sirovo+' ADC',{vlaga:+v.toFixed(2),alarmTla:v<threshold,temperatura:+s.temperatura,...(set==='jagode'?{alarmZraka:+s.temperatura<18||+s.temperatura>22}:{}),slanje:!drop(i)}),
      line('Drugi klijent',history.map(r=>r.id),last?{id:last.id,vrijeme:new Date(last.t).toISOString(),vlaga:+last.v.toFixed(2),starost:age,svjeze:age!<=fresh}:'bez zapisa')];
  });
}
const expectedStatus:Record<string,number>={T03:201,T07:204,T08:404,P01:404,P02:400,P03:400,P04:400,P05:400,P06:415,V02:201,V08:400,V10:204,K05:404,K06:201,K07:201,K08:400,K09:409};
function expectedBody(id:string,body:any,ids:Record<string,number>):boolean {
  const list=(a:unknown[])=>Array.isArray(body)&&JSON.stringify(body.map(m=>m.id))===JSON.stringify(a);
  const rec=(i:number,u:string,v:number)=>body?.id===i&&body.uredajId===u&&body.vrijednost===v;
  switch(id){
    case 'T01': case 'P07': return list([3]);
    case 'T02':case 'T09':case 'V06':case 'K18':return rec(3,'P1',20.5)&&body.jedinica==='°C';
    case 'T03':case 'T04':return rec(ids.idTemp,'P1',24);
    case 'T05':case 'T06':return rec(ids.idTemp,'P1',25);
    case 'T07':case 'V10':return body===undefined;
    case 'V01':case 'V05':case 'K04':return list([]);
    case 'V02':case 'V03':return rec(ids.idVlage,'P1',27)&&body.jedinica==='%';
    case 'V04':case 'V11':return body?.id==='P1'&&JSON.stringify(body.mjerenja.map((m:any)=>m.id).sort())===JSON.stringify((id==='V04'?[3,ids.idVlage]:[3]).sort());
    case 'V07':case 'V09':return rec(ids.idVlage,'P1',100);
    case 'K01':return list([1,2,3,4]);
    case 'K02':return list([2,3]);
    case 'K03':return list([3]);
    case 'K06':case 'K11':return rec(ids.idP1,'P1',31.5);
    case 'K07':case 'K12':case 'K17':return rec(ids.idP2,'P2',18.5);
    case 'K10':return list([1,2,3,ids.idP1,4,ids.idP2]);
    case 'K13':case 'K14':return rec(ids.idP1,'P1',32);
    case 'K15':return body?.id==='P1' && body.mjerenja.length===4 && body.mjerenja.some((m:any)=>m.id===ids.idP1&&m.vrijednost===32);
    case 'K16':return rec(2,'P1',27);
    default:return typeof body?.greska==='string';
  }
}
async function runBank(db:StudyDatabase,group:string,to:string){
  const cases=fixtures.http.filter(r=>r.id[0]===group);
  if(!cases.some(r=>r.id===to))throw Error('Odaberi završnu oznaku iz skupa '+group+'.');
  await db.seed(group==='K'?measures:[measures[2]]);
  const rows:Row[]=[],ids:Record<string,number>={};
  if(group==='V')rows.push(line('V01 prije proširenja','GET /api/vlaga',(await request(db,'GET','/api/vlaga',undefined,bookApi.replace('if (api !==','if (ruta === "vlaga" || api !=='))).status,404,1));
  for(const c of cases){
    const url=c.url.replace(/\{\{(\w+)\}\}/g,(_,k)=>String(ids[k]));
    const before=await db.rows(),res=await request(db,c.method,url,c.body,bookApi,c.type);
    if(res.status===201)ids[({T03:'idTemp',V02:'idVlage',K06:'idP1',K07:'idP2'} as Record<string,string>)[c.id]]=res.tijelo.id;
    const after=await db.rows(),expected=expectedStatus[c.id]??200,delta=expected===201?1:expected===204?-1:0;
    const effect=after.length===before.length+delta&&(expected<400||JSON.stringify(before)===JSON.stringify(after));
    const validBody=expectedBody(c.id,res.tijelo,ids);
    rows.push(line(c.id+' · '+(res.status===expected&&validBody&&effect?'prolazi':'odstupanje'),
      c.method+' '+url+(c.type?' · '+c.type:'')+(c.body?' · '+c.body:''),{status:res.status,tijelo:res.tijelo??null,redaka:[before.length,after.length],ocekivano:expected,tijeloIspravno:validBody,ucinakIspravan:effect}));
    if(c.id===to)break;
  }
  return rows;
}
export async function runBook(job:BookJob,execute:Execute):Promise<Row[]>{
  const {id,mode}=job,p=job.params as Record<string,any>;
  const db=new StudyDatabase(execute);
  if(['T','P','V','K'].includes(mode))return runBank(db,mode,String(p.doSlucaja));
  if(mode==='Projekt'&&id==='Z3.5')return [...lights(p.koraci,false,280,false),...csvRows('T2',Number(p.granica),false)];
  if(mode==='Projekt'&&id==='Z6.4')return soil('jagode',i=>p.prekid14&&i===1,120,Number(p.prag));
  if(id.startsWith('Z1.'))return lights(['dodir '+p.x+' '+p.y],!!p.izostaviPotvrdu,Number(p.desniRub),false);
  if(id.startsWith('Z2.'))return csvRows(p.skup,Number(p.granica),!!p.izostaviZadnji);
  if(id.startsWith('Z3.'))return lights([p.prijepis],false,280,!!p.dodajPravilo);
  if(id.startsWith('Z4.')){
    const radios:Record<string,string[]>={skola:['Wi-Fi','BLE','NB-IoT'],polica:['BLE'],gredica:['NB-IoT']};
    const viable=radios[p.mjesto]?.includes(p.tehnologija)&& (p.tehnologija!=='BLE'||p.pristupnik);
    return [line('P1 · isti paket',p,viable?'isporučen':'prekid'),line('Neovisno čitanje','P1 / 638 ADC uz reference 800 i 200',viable?'27 %':'nema novog uzorka')];
  }
  if(id.startsWith('Z5.'))return [line('POST mjerenja',{oznaka:p.oznaka,vlaga:p.vlaga},Number.isFinite(p.vlaga)&&p.vlaga>=0&&p.vlaga<=100?201:400),
    line('Drugi klijent','GET prihvaćenih ID-eva',Number.isFinite(p.vlaga)&&p.vlaga>=0&&p.vlaga<=100?[{id:1,oznaka:p.oznaka,vlaga:p.vlaga}]:[])];
  if(id.startsWith('Z6.'))return soil(p.skup,i=>i>=p.prekidOd&&i<=p.prekidDo,Number(p.svjezina),Number(p.prag));
  await db.seed(mode==='Projekt'&&id==='I9.3'||id.startsWith('I9.')?[measures[2]]:measures);
  const url='/api/mjerenja',ask=(dev:string,value:number,kind:string,time:string)=>request(db,'POST',url,reading(dev,value,kind,stamp(time)));
  if(mode==='Projekt'&&id==='I5.3'){
    await db.orm('await uredaji.save({id:ulaz,naziv:"Gredica pod tunelom"});',p.uredaj);
    const h=await ask(p.uredaj,p.vlaga,'vlagaTla','09:12:00'),t=await ask(p.uredaj,p.temperatura,'temperatura','09:12:00');
    const copy=db.copy();
    if(p.migrirajKopiju){copy.model=locationModel;await copy.action('migrate');await copy.orm('await uredaji.update(ulaz.uredaj,{lokacija:ulaz.lokacija});await mjerenja.update(ulaz.id,{vrijednost:ulaz.ispravak});',{...p,id:h.tijelo.id});}
    return [line('Izvornik · vlaga',h.tijelo.id,(await get(db,url+'/'+h.tijelo.id)).tijelo),line('Ponovno otvorena kopija · vlaga',h.tijelo.id,(await get(copy,url+'/'+h.tijelo.id)).tijelo),
      line('Povezano drugo mjerenje',t.tijelo.id,(await get(copy,url+'/'+t.tijelo.id)).tijelo),line('Uređaj u kopiji',p.uredaj,await copy.orm('return await uredaji.findOneByOrFail({id:ulaz});',p.uredaj))];
  }
  if(mode==='Projekt'&&id==='I9.3'){
    const a=await request(db,'POST','/api/temperatura',{uredajId:p.uredaj,vrijednost:p.vrijednost,vrijeme:stamp('09:12:00')});
    const b=await request(db,'POST','/api/vlaga',{uredajId:p.uredaj,vrijednost:p.vrijednost,vrijeme:stamp('09:12:00')});
    const path=p.zamijeniDohvat?'/api/vlaga/'+a.tijelo.id:a.location!;
    return [line('Temperatura',a.location,(await get(db,a.location!)).tijelo),line('Vlaga',b.location,(await get(db,b.location!)).tijelo),line('Provjera rute',path,(await get(db,path)).status),line('Stari temperaturni resurs','/api/temperatura/3',(await get(db,'/api/temperatura/3')).tijelo)];
  }
  if(mode==='Projekt'&&id==='I14.3'){
    const time='09:'+String(p.minuta).padStart(2,'0')+':00',a=await ask(p.uredaj1,p.vlaga,'vlagaTla',time),b=await ask(p.uredaj2,p.temperatura,'temperatura',time);
    const prev=(await db.rows()).length,bad=p.odbijeniUzrok===null?undefined:await ask(p.uredaj1,p.odbijeniUzrok,'vlagaTla',time);
    return [line('Drugi klijent nakon ponovnog otvaranja',a.location,(await get(db,a.location!)).tijelo),line('Drugi prihvaćeni ID',b.location,(await get(db,b.location!)).tijelo),
      line('Pokušaj i broj redaka',p.odbijeniUzrok,[bad?.status??'bez pokušaja',prev,(await db.rows()).length]),line('Alarm u terminu mjerenja',time,p.vlaga<30),
      line('Starost zapisa (s)','u 09:'+p.provjera,(p.provjera-p.minuta)*60)];
  }
  if(mode==='Atomska serija'){
    const prev=await db.rows();
    const res=await db.orm(`try{await baza.transaction(async manager=>{
  const rep=manager.getRepository("Mjerenje");
  for (const [i,v] of ulaz.serija.entries()){
    if(!Number.isFinite(v)||v<0||v>100)throw Error("izvan raspona");
    const vrijeme=ulaz.duplikat?0:7200000+i*1000;
    const duplicate=await rep.findOneBy({uredaj:{id:"P1"},vrijeme,jedinica:"%"});
    if(duplicate)throw Error("duplikat");
    await rep.save({uredaj:{id:"P1"},vrijednost:v,jedinica:"%",vrijeme});
  }
});return "prihvaćena";}catch(e){return e.message;}`,p);
    return [line('Odluka za cijelu seriju',p.serija,res),line('Novi retci nakon otvaranja','atomska transakcija',(await db.rows()).length-prev.length)];
  }
  if(id.startsWith('I1.'))return [line('Objekt prema ID-u',p.id,(await get(db,url+'/'+p.id)).tijelo)];
  if(id.startsWith('I2.')){const res=await ask(p.uredaj,p.vrijednost,'vlagaTla','09:'+String(p.minuta).padStart(2,'0')+':00');return [line('Pokušaj upisa',p,res),line('Redaka nakon otvaranja','neovisni upit',(await db.rows()).length)];}
  if(id.startsWith('I3.')||id.startsWith('I12.')){
    const od=Date.parse(stamp(p.od))-Date.parse(stamp('08:00:00')),doMs=Date.parse(stamp(p.do))-Date.parse(stamp('08:00:00'));
    if(!Number.isFinite(od)||!Number.isFinite(doMs)||doMs<=od)throw Error('Upiši dva valjana vremena u redoslijedu od, do.');
    const r=(await db.rows()).filter(m=>m.uredaj===p.uredaj&&(!p.velicina||p.velicina===(m.jedinica==='%'?'vlagaTla':'temperatura'))&&m.vrijeme>=od&&(p.interval==='[od, do]'?m.vrijeme<=doMs:m.vrijeme<doMs));
    return [line('Odabrani interval',p,r.map(v=>v.id)),...r.map(v=>line('Mjerenje '+v.id,v.uredaj,v))];
  }
  if(id.startsWith('I4.')){
    const r=await ask(p.uredaj,p.vlaga,'vlagaTla','09:12:00'),copy=db.copy();
    if(p.migracija){copy.model=locationModel;await copy.action('migrate');}
    return [line('Stupci uređaja','nakon otvaranja',await copy.orm('return (await baza.query("PRAGMA table_info(uredaji)")).map(x=>x.name);')),
      line('Raniji i dodani ID-evi','kopija',(await copy.rows()).map(m=>[m.id,m.uredaj])),line('Dohvat novog uzorka',r.location,(await get(copy,r.location!)).tijelo)];
  }
  if(id.startsWith('I5.')){
    const mem=await db.orm('const m=await mjerenja.findOneByOrFail({id:ulaz.id});m.vrijednost=ulaz.vrijednost;if(ulaz.spremi)await mjerenja.save(m);return m.vrijednost;',p);
    return [line('Radni objekt',p.id,mem),line('Novi kontekst',p.id,(await get(db,url+'/'+p.id)).tijelo)];
  }
  if(id.startsWith('I6.')){
    const o=p.camelCase?{uredajId:p.uredaj,vrijednost:p.vrijednost}:{UredajId:p.uredaj,Vrijednost:p.vrijednost};
    return [line('Serijalizirani objekt',p.camelCase?'camelCase':'PascalCase',JSON.stringify(o)),line('Ponovno učitani objekt','JSON.parse',JSON.parse(JSON.stringify(o)))];
  }
  if(id.startsWith('I7.')){
    const res=await request(db,'PUT',url+'/'+p.id,reading(p.uredaj,35,'vlagaTla',stamp('09:00:00')));
    const out=[line('PUT za postojeći ID',p.id,res)];
    for(const dev of ['P1','P2'])out.push(line('Filtar uređaja',dev,(await get(db,url+'?uredajId='+dev)).tijelo.map((v:any)=>v.id)));
    return out;
  }
  if(id.startsWith('I8.')){
    const res=await request(db,'POST',url,reading('P1',24,'temperatura',p.vrijeme));return [line('Provjera stvarnog kalendarskog datuma',p.vrijeme,res),line('Kontrolni ID 3','GET',(await get(db,url+'/3')).tijelo),line('Ukupno zapisa','nakon pokušaja',(await db.rows()).length)];
  }
  if(id.startsWith('I9.')){
    const api=p.prosirenaRuta?bookApi:bookApi.replace('if (api !==','if (ruta === "vlaga" || api !==');
    return [line('Nova ruta','GET /api/vlaga',await request(db,'GET','/api/vlaga',undefined,api)),line('Raniji ugovor','GET /api/temperatura/3',await request(db,'GET','/api/temperatura/3',undefined,api))];
  }
  if(id.startsWith('I10.'))return [line('Drugi klijent','priključak '+p.klijent,p.klijent===p.prikljucak?(await get(db,url+'/2')).tijelo:'veza nije uspostavljena')];
  if(id.startsWith('I11.')){
    const r=(await db.rows()).filter(r=>r.id===2||r.id===3);
    return r.map(m=>line('Izlazni DTO za ID '+m.id,'jedinica u bazi '+m.jedinica,{vrijednost:m.vrijednost,jedinica:p.jedinicaIzBaze?m.jedinica:'%'}));
  }
  if(id.startsWith('I13.')){
    const res=await ask(p.uredaj,p.vlaga,'vlagaTla','08:'+String(p.minuta).padStart(2,'0')+':00');return [line('POST iz čvora',p,res),line('Trajna mjerenja','ponovno otvori',(await db.rows()).map(m=>m.id))];
  }
  const created=await ask('P1',31.5,'vlagaTla','08:05:00');
  await request(db,'PUT',created.location!,reading('P1',32,'vlagaTla',stamp('08:05:00')));
  const actual=(await get(db,created.location!)).tijelo.vrijednost;
  return [line('GET nakon otvaranja',created.location!,actual),line('Usporedba s očekivanjem',p.ocekujem,actual===p.ocekujem?'prolazi':'odstupanje')];
}
