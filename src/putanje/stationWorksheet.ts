import {fourthLesson} from './plan';
import type {PathId} from '../grade4/catalog';
import type {Attachment} from './physical';

// Equipment and measurement point shared by consecutive dvosati of a topic.
const benches:Record<string,string>={
  Z1:'Školska pločica, zaslon ILI9341 i digitalizator XPT2046',Z2:'Školski temperaturni senzor i računalo s grafom',
  Z3:'Mikrofon, govorno sučelje i upravljani izlaz',Z4:'Dva školska uređaja s odabranom komunikacijskom vezom',
  Z5:'Senzorski čvor, lokalna REST usluga i preglednik',Z6:'Senzor vlage tla, školska pločica i lokalni prikaz',
  I:'Računalo sa školskim ORM projektom i trajnom bazom', HTTP:'Školski API, njegova baza i zasebni HTTP klijent',
  U1:'Školski mikroupravljač s analognim ulazom i voltmetar',U2:'Tipkalo i mikroupravljač s vremenskim zapisom',
  U3:'Postaja za kontrolu pristupa sa servom',PLC:'Školski nastavni PLC panel, programska stanica i pripadna shema',
  U5:'Školska testna usluga, klijent i pripremljeni računi',U6:'Školska testna usluga i pripremljene uloge',
  U7:'Senzor osvijetljenosti, mjerač vremena i postaja rasvjete',U8:'Postaja rasvjete sa senzorima svjetlosti i prisutnosti',
  U9:'Postaja rasvjete sa stvarnim relejem i simulacijski trag istog ulaznog niza',
};
type Metric='raw'|'adc'|'count'|'binary'|'http'|'time'|'lux'|'volts'|'temp'|'pixels'|'angle'|'humidity'|'id';
const units:Record<Metric,string>={raw:'sirovi ADC kod',adc:'ADC kod',count:'broj',binary:'0 ili 1',http:'HTTP status',time:'ms',lux:'lx',volts:'V',temp:'°C',pixels:'px',angle:'°',humidity:'%',id:'ID'};
type Spec=[point:string,metric:Metric,rows:number,files?:string[]];
const tasks:Record<string,Spec>={
  'Z1.1':['Označeno mjesto dodira na digitalizatoru','raw',3,['Shema','Fotografija sklopa']],
  'Z1.2':['Vodoravna koordinata referentne točke i nove ispitne točke','pixels',3],
  'Z1.3':['Stanje izlaza u sredini, na rubu i izvan tipke','binary',3],
  'Z2.1':['Očitanje senzora i pripadna vrijednost izvezenog niza','temp',3,['Datoteka mjerenja']],
  'Z2.2':['Temperatura u izvornom nizu i na grafu, uključujući maksimum','temp',2,['Označeni graf']],
  'Z3.1':['Prepoznata ciljana riječ pri ponavljanju naredbe','binary',3],
  'Z3.2':['Očekivano i opaženo stanje izlaza nakon izgovora','binary',3],
  'Z3.3':['Stanje izlaza nakon izgovora i ponovljenog pokušaja','binary',2],
  'Z4.1':['Broj isporučenih poruka na dvjema udaljenostima','count',2],
  'Z5.1':['Temperatura istog uzorka na čvoru i poslužitelju','temp',2,['Dnevnik pristupa']],
  'Z5.2':['Status dohvata i status odbijenog zahtjeva','http',2,['Zahtjevi i odgovori']],
  'Z6.1':['Ponovljeno sirovo očitanje mokre i suhe reference','adc',2],
  'Z6.2':['Stanje lokalnog izlaza tijekom prekida i nakon oporavka','binary',2],
  'I2.1':['Broj spremljenih mjerenja nakon valjanog i odbijenog upisa','count',2,['Projekt','Prikaz sheme']],
  'I3.1':['Broj redaka vraćenih vremenskim i praznim upitom','count',2,['Podaci i upiti']],
  'I4.1':['ID istog zapisa prije i poslije migracije','id',2,['Zapis migracije']],
  'I5.1':['ID promijenjenog i usporednog zapisa nakon otvaranja','id',2,['Projektna baza']],
  'I6.1':['Odgovor poslužitelja na valjan i nevaljan JSON','http',2,['Izvor usluge','HTTP dnevnik']],
  'I7.1':['Statusi četiriju metoda i završnog dohvata','http',5,['HTTP dnevnik']],
  'I8.1':['Broj redaka u bazi nakon valjanog, rubnog i nevaljanog unosa','count',3],
  'I9.1':['Broj vraćenih zapisa na temperaturnoj ruti i ruti vlage','count',2,['Izvor izmjene']],
  'I9.2':['Status odgovora za dva ranije podržana slučaja','http',2],
  'I10.1':['ID trajnog zapisa prije i poslije ponovnog pokretanja','id',2,['Konfiguracija bez pristupnih tajni']],
  'I11.1':['Broj javnih polja za isti zapis na dvama klijentima','count',2,['Odgovori i usporedni redak']],
  'I12.1':['Broj zapisa u vremenskom filtru prije i poslije ponovnog pokretanja','count',2],
  'I13.1':['Broj redaka u tablici nakon dva rubna i jednog nevaljanog upisa','count',3,['Zapis statusa']],
  'I14.1':['ID uzorka na poslužitelju i kod klijenta za dva prihvatna pokusa','id',2,['Izvor projekta','Shema']],
  'U1.1':['Napon izračunan iz ADC očitanja i napon izmjeren voltmetrom','volts',3],
  'U1.2':['Izračunani i očitani izlazni kod nakon ograničenja','count',2,['Izvor programa']],
  'U2.1':['Broj pritisaka tipkala i broj detektiranih događaja','count',2,['Vremenski trag']],
  'U3.1':['Položaj serva uz dopuštenu i odbijenu oznaku','angle',2,['Shema']],
  'U3.2':['Vrijeme do zaključavanja za dva roka dozvole','time',2],
  'PLC.1':['Broj spojeva prema shemi i broj potvrđen na označenoj grani','count',2,['Označena shema panela']],
  'PLC.2':['Stanje izlaza u simulaciji i na lampici panela','binary',3],
  'PLC.3':['Zadana i izmjerena odgoda izlaza za dva pokretanja','time',2],
  'PLC.4':['Stanje promatranog izlaza pri prijelazu, prekidu i povratku','binary',3],
  'PLC.5':['Stanje izlaza pri pokretanju, prekidu i ponovnom početku','binary',3,['Izvor PLC programa']],
  'U5.1':['Dozvola pripremljenog računa prema pravilu i opaženoj odluci','binary',3],
  'U5.2':['Prihvat veze na klijentu za potvrđeni i kontrolni primjer','binary',2,['Potvrda klijenta']],
  'U6.1':['Broj dopuštenih zahtjeva u istom nizu prije i poslije primjene politike','count',2,['Dnevnik odluka']],
  'U6.2':['Dopuštenje pripremljene radnje prema ulozi i opaženoj odluci','binary',2],
  'U7.1':['Osvijetljenost na položaju senzora u različitim uvjetima','lux',3],
  'U7.2':['Dopušteno i izmjereno kašnjenje izlaza','time',1],
  'U8.1':['Očitanje analognog ulaza pri trima razinama svjetlosti','adc',3,['Shema']],
  'U8.2':['Vrijeme povratka signala prisutnosti u mirovanje','time',2],
  'U8.3':['Izlaz za četiri kombinacije svjetlosti i prisutnosti','binary',4],
  'U8.4':['Izlaz pri ručnom preuzimanju i povratku u automatiku','binary',2,['Izvor izmjene']],
  'U9.1':['Broj promjena izlaza u simulaciji i na kontaktu releja za isti niz','count',2,['Trag simulacije','Mjerenje releja']],
  'U9.2':['Broj preklapanja u simulaciji i na releju prije i nakon promjene praga','count',2,['Trag simulacije','Mjerenje releja']],
  'U9.3':['Broj preklapanja u simulaciji i na releju prije i nakon dorade','count',2,['Trag simulacije','Mjerenje releja','Program']],
};
export const stationKey=(path:string,id:string)=>path+'/'+id.replace(/^Š-/,'S-');
export function benchSpec(id:string){
  const code=id.replace(/^Š-/,''),spec=tasks[code];
  if(!id.startsWith('Š-')||!spec)return undefined;
  const [point,metric,rows,files=[]]=spec,topic=code.split('.')[0];
  const bench=topic.startsWith('I')?(Number(topic.slice(1))<6?'I':'HTTP'):topic;
  const raw=metric==='raw',relay=topic==='U9',nominal=['binary','http','id'].includes(metric);
  return {point,metric,rows,files,equipment:benches[bench],unit:units[metric],
    first:raw?'Sirovi X':relay?'Simulacija':'Očekivana ili referentna vrijednost',
    second:raw?'Sirovi Y':relay?'Fizički relej':'Očitana vrijednost',
    calculation:raw?'Raspon X (najveći X − najmanji X)':nominal?'Broj podudarnih parova':'Najveće apsolutno odstupanje između dvaju stupaca'};
}
export interface Sample { label:string; first:string; second:string; observation?:string }
export interface BenchWork {rows:Sample[];result:string}
export const emptyBench=():BenchWork=>({rows:[],result:''});
function parseNumber(s:string){return /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s.trim())?Number(s.trim().replace(',','.')):NaN;}
export function readBench(v:any,id:string):BenchWork {
  if(v===undefined)return emptyBench();
  const text=(s:unknown,n:number)=>typeof s==='string' && s.length<=n;
  if(!benchSpec(id)||!v||!Array.isArray(v.rows)||v.rows.length>24||!text(v.result,40)||
      !v.rows.every((r:any)=>r && text(r.label,120)&&text(r.first,40)&&text(r.second,40)&&(r.observation===undefined||text(r.observation,400))))throw Error('Provjeri oblik mjerne tablice.');
  return {rows:v.rows.map((r:Sample)=>({label:r.label,first:r.first,second:r.second,...(r.observation?{observation:r.observation}:{})})),result:v.result};
}
export function benchChecks(id:string,data:BenchWork,files:Attachment[],note:string){
  const s=benchSpec(id)!;
  const valid=(n:number)=>Number.isFinite(n) && Math.abs(n)<=1e10 && (s.metric==='temp'||n>=0) &&
    (!['raw','adc','count','binary','http','id'].includes(s.metric)||Number.isSafeInteger(n)) &&
    (s.metric!=='raw'||n<=4095) && (s.metric!=='binary'||n<=1) && (s.metric!=='http'||(n>=100&&n<=599));
  const rows=data.rows.map(r=>[parseNumber(r.first),parseNumber(r.second)]);
  const complete=rows.length>=s.rows && rows.every(r=>r.every(valid)) && data.rows.every(r=>r.label.trim()) &&
    new Set(data.rows.map(r=>r.label.trim().toLowerCase())).size===rows.length &&
    (s.metric!=='raw'||new Set(rows.map(r=>r.join('/'))).size>=s.rows);
  const x=rows.map(r=>r[0]);
  const expected=s.metric==='raw'?Math.max(...x)-Math.min(...x):['binary','http','id'].includes(s.metric)?
    rows.filter(([a,b])=>a===b).length:Math.max(...rows.map(([a,b])=>Math.abs(a-b)));
  const calculated=complete && Math.abs(parseNumber(data.result)-expected)<0.00051;
  const missing=s.files.filter(role=>!files.some(f=>f.role===role&&f.data.length>0));
  return {complete,calculated,missing,notePresent:Boolean(note.trim())};
}
export function benchProfile(path:PathId,id:string){
  const l=fourthLesson(path,id)!,s=benchSpec(id)!,key=stationKey(path,id);
  const criteria=[
    {id:'mjerenja',description:'Popunjeni označeni parovi mjerenja u traženoj jedinici ('+s.unit+').',maxPoints:2},
    {id:'izracun',description:s.calculation+' prema predanoj tablici.',maxPoints:2},
    {id:'izvedba',description:'Po 1 bod za pripremu postaje, ispravan postupak, podudarnost dokaza s mjerenjem i ponovljivost izvedbe. Traženi dokaz: '+l.proof,maxPoints:4},
    {id:'tumacenje',description:'1 bod za usporedbu opažanja s očekivanjem i 1 bod za obrazloženje podudarnosti ili odstupanja.',maxPoints:2},
  ];
  return {id:'29D-'+key.replace('/','-')+'@1',taskKey:key,kind:'physical-bench',checkerVersion:'29D.1',
    targets:['postaja4'],title:id+' · '+l.title,instructions:'Podaci i izračun nose 4 boda. Nastavnik pregledava praktičnu izvedbu i obrazloženje za preostalih 6.',
    criteria,contract:{version:1,path,unit:id,suite:'29D.1',scenario:{metric:s.metric,minRows:s.rows},limits:{projectBytes:5242880,outputBytes:65536},requiredFiles:s.files,manual:['izvedba','tumacenje']}};
}
