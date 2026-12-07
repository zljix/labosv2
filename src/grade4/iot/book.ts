import sources from './sources.json';
import fixtures from './fixtures.json';
import type {Draft} from '../drafts';
import type {RowView} from './definitions';

export type Source={chapter:number;source:string;tag:string;title:string;proof:string;a?:string;b?:string};
export const forLesson=(id:string):Source[]=>Object.hasOwn(sources,id)?sources[id as keyof typeof sources]:[];
export type BookJob={id:string;mode:string;params:Record<string,unknown>};
export type BookCapture={job:BookJob;rows:RowView[]};
export type BookWork={version:1;selected:number;mode:string;input:string;A?:BookCapture;B?:BookCapture};
export const defaultBook=(id:string):BookWork=>({version:1,selected:Math.max(0,forLesson(id).findIndex(r=>r.source===(defaultMode(id)==='Projekt'?'Završni projekt':'Pokus A/B'))),mode:defaultMode(id),input:JSON.stringify(initialParams(id,defaultMode(id),false),null,2)});
export function defaultMode(id:string) {
  if(['Z3.5','Z6.4','I5.3','I9.3','I14.3'].includes(id))return 'Projekt';
  return 'Radni prilog';
}
export const bankModes = (id:string) => /^I[6-9]\./.test(id)?['T','P','V']:/^I1[0-4]\./.test(id)?['K']:[];
export const canBook=(id:string)=>forLesson(id).length>0 || id==='I5.4';
export function initialParams(id:string,mode:string,b:boolean):Record<string,unknown> {
  if(['T','P','V','K'].includes(mode))return {doSlucaja:fixtures.http.filter(r=>r.id[0]===mode).at(-1)?.id??''};
  if(mode==='Projekt'){
    if(id==='Z3.5')return {koraci:b?['dodir 80 110','dodir 245 120','dodir 80 190']:['uključi svjetlo kod ploče','dodir 245 120','isključi svjetlo kod ploče'],granica:50};
    if(id==='Z6.4')return {prekid14:b,prag:50};
    if(id==='I5.3')return {uredaj:'P7',vlaga:44,temperatura:17.5,migrirajKopiju:b,lokacija:'Tunel',ispravak:43};
    if(id==='I9.3')return {uredaj:'P2',vrijednost:36,zamijeniDohvat:b};
    if(id==='I14.3')return {uredaj1:'P1',vlaga:29,uredaj2:'P2',temperatura:19.25,odbijeniUzrok:b?110:null,minuta:12,provjera:14};
  }
  if(mode==='Atomska serija')return {serija:b?[31,110,33]:[31,32,33],duplikat:false};
  if(id.startsWith('Z1'))return {x:245,y:120,desniRub:280,izostaviPotvrdu:b};
  if(id.startsWith('Z2'))return {skup:id==='Z2.2'?'T1':'T2',granica:b&&id!=='Z2.2'?60:50,izostaviZadnji:b&&id==='Z2.2'};
  if(id.startsWith('Z3'))return {prijepis:'pripremi ploču za pisanje',dodajPravilo:b};
  if(id.startsWith('Z4'))return {mjesto:b?'polica':'skola',tehnologija:'Wi-Fi',pristupnik:true};
  if(id.startsWith('Z5'))return {vlaga:b?'48.5':48.5,oznaka:'P1-0801'};
  if(id.startsWith('Z6'))return {skup:id==='Z6.3'?'gredica':'jutro',prekidOd:1,prekidDo:2,svjezina:b?119:120,prag:id==='Z6.3'?35:30};
  if(id.startsWith('I1.'))return {id:b?3:4};
  if(id.startsWith('I2.'))return {uredaj:'P2',vrijednost:42,minuta:b?2:0};
  if(id.startsWith('I3.'))return {uredaj:'P2',velicina:b?'temperatura':'vlagaTla',od:'09:00:00',do:'09:04:00',interval:'[od, do)'};
  if(id.startsWith('I4.'))return {migracija:b,vlaga:42,uredaj:'P2'};
  if(id.startsWith('I5.'))return {id:3,vrijednost:21.25,spremi:b};
  if(id.startsWith('I6.'))return {camelCase:!b,uredaj:'P1',vrijednost:24};
  if(id.startsWith('I7.'))return {id:4,uredaj:b?'P1':'P2'};
  if(id.startsWith('I8.'))return {vrijeme:b?'2027-02-29T08:00:00Z':'2028-02-29T08:00:00Z'};
  if(id.startsWith('I9.'))return {prosirenaRuta:b};
  if(id.startsWith('I10.'))return {prikljucak:b?5183:5182,klijent:b?5183:5182};
  if(id.startsWith('I11.'))return {jedinicaIzBaze:b};
  if(id.startsWith('I12.'))return {uredaj:'P2',od:'08:01:00',do:b?'09:00:01':'09:00:00',interval:'[od, do)'};
  if(id.startsWith('I13.'))return {uredaj:b?'P2':'P1',minuta:1,vlaga:27};
  return {ocekujem:b?32:31.5};
}
export function readBook(id:string,x:any):BookWork {
  if(!x||x.version!==1||!Number.isInteger(x.selected)||x.selected<0||x.selected>=Math.max(1,forLesson(id).length)||
    typeof x.input!=='string'||x.input.length>8000||typeof x.mode!=='string'||x.mode.length>80)throw Error('Oštećen zapis knjiške inačice.');
  const result:BookWork={version:1,selected:x.selected,mode:x.mode,input:x.input};
  for(const slot of ['A','B'] as const){
    const c=x[slot];if(c===undefined)continue;
    if(!c||c.job?.id!==id||typeof c.job.mode!=='string'||!c.job.params||JSON.stringify(c.job.params).length>8000||!Array.isArray(c.rows)||c.rows.length>100||
      c.rows.some((r:RowView)=>!r||[r.label,r.input,r.value].some(v=>typeof v!=='string'||v.length>12000)))throw Error('Nevaljan trag knjiške inačice.');
    result[slot]={job:c.job,rows:c.rows.map(({label,input,value}:RowView)=>({label,input,value}))};
  }
  return result;
}
export function bookReport(d:Draft) {
  const b=d.bookWork;
  if(!b)return [];
  const s=forLesson(d.unit)[b.selected];
  const lines=['Inačica iz nastavnih materijala',s?.title??b.mode,s?.proof??''];
  for(const slot of ['A','B'] as const){const c=b[slot];if(c)lines.push('Pokus '+slot+' · '+c.job.mode,JSON.stringify(c.job.params),...c.rows.map(r=>r.label+' | '+r.input+' | '+r.value));}
  return lines;
}
