import {runBook} from './bookTrials';
import {initialParams, type BookWork} from './book';
import type {Execute} from './database';
import {line,type Row,type RowView} from './definitions';

export async function verifyBook(id:string,work:BookWork,execute:Execute):Promise<Row[]> {
  const {A,B}=work;
  if(!A||!B)throw Error('Prvo spremi tragove inačica A i B.');
  const result:Row[]=[];
  let replayB:RowView[]=[];
  for(const [slot,c] of [['A',A],['B',B]] as const) {
    const replay=await runBook(c.job,execute);
    if(slot==='B')replayB=replay;
    const same=(r:RowView,i:number)=>c.rows[i]?.label===r.label&&c.rows[i].input===r.input&&c.rows[i].value===r.value;
    result.push(line('Obnovljeni trag '+slot,'ponovno izvođenje iz spremljenih ulaza',replay.length===c.rows.length&&replay.every(same)?'podudara se':'razlikuje se','podudara se',1));
  }
  const check=(name:string,rule:string,actual:unknown,expected:unknown)=>result.push(line(name,rule,actual,expected,2));
  if(['T','P','V','K'].includes(work.mode)){
    const cases=await runBook({id,mode:work.mode,params:initialParams(id,work.mode,true)},execute);
    const count=cases.filter(x=>x.label.includes(' · ')).length;
    check('Skup zahtjeva '+work.mode,'očekivani status, tijelo i ponovno pročitani podatci',cases.filter(x=>x.label.endsWith(' · prolazi')).length,count);
  } else if(work.mode==='Atomska serija'){
    for(const [key,values,dup,want] of [['Valjana pošiljka',[31,32,33],false,3],['Nevaljana stavka',[31,110,33],false,0],['Duplikat',[31,32,33],true,0]] as const){
      const rows=await runBook({id,mode:work.mode,params:{serija:values,duplikat:dup}},execute);
      check(key,'novi retci nakon ponovnog otvaranja',Number(rows.at(-1)?.value),want);
    }
  } else if(work.mode==='Radni prilog' && /^I(3|12)\./.test(id)){
    const adjacent=async(od:string,end:string,interval:string)=>JSON.parse((await runBook({id,mode:work.mode,params:{uredaj:'P1',od,do:end,interval}},execute))[0].value);
    check('Prvi poluotvoreni interval','[08:00, 08:01)',await adjacent('08:00:00','08:01:00','[od, do)'),[1]);
    check('Susjedni poluotvoreni interval','[08:01, 08:02)',await adjacent('08:01:00','08:02:00','[od, do)'),[2,3]);
    check('Isti filtar s uključenim krajem','[08:00, 08:01]',await adjacent('08:00:00','08:01:00','[od, do]'),[1,2,3]);
  } else if(id.startsWith('Z2.') && work.mode==='Radni prilog'){
    for(const limit of [50,60]){
      const rows=await runBook({id,mode:work.mode,params:{skup:'T2',granica:limit}},execute);
      check('T2 uz granicu '+limit+' °C','0 / prazno / 55 °C',[rows[1].value,rows[2].value,rows[4].value],['valjano','izostalo',limit<55?'izvan granice':'valjano']);
    }
  } else if(work.mode==='Projekt'){
    const rows=replayB;
    const value=(i:number)=>JSON.parse(rows[i].value);
    if(id==='Z3.5') {
      const final=rows.filter(r=>r.label.startsWith('Naredba ')).at(-1);
      const state=final&&JSON.parse(final.value);
      check('Zona Ploča / Klupe','završno stanje i potvrđeni krugovi',[state?.Ploča,state?.Klupe,state?.poruka],[0,1,'potvrđeno']);
      check('T2 u 14:08','uz gornju granicu 50 °C',rows.find(r=>r.label.includes('14:08'))?.value,'izvan granice');
    } else if(id==='Z6.4'){
      check('J1 u 14 sati','lokalno očitanje, izostalo slanje i zadnji udaljeni uzorak',[value(2).slanje,value(3).vrijeme?.substring(11,16)],[false,'06:00']);
      check('J1 u 22 sata','novi vlastiti trenutak uzorka',value(5).vrijeme?.substring(11,16),'22:00');
    } else if(id==='I5.3'){
      check('Izvornik i kopija P7','isti ID prije i nakon korekcije',[value(0).vrijednost,value(1).vrijednost,value(0).id===value(1).id],[44,43,true]);
      check('Drugo mjerenje i lokacija','svježe čitanje kopije',[value(2).uredajId,value(2).vrijednost,value(3).lokacija],['P7',17.5,'Tunel']);
    } else if(id==='I9.3'){
      check('Dva resursa uređaja P2','ista vrijednost, različite veličine',[value(0).vrijednost,value(0).jedinica,value(1).vrijednost,value(1).jedinica],[36,'°C',36,'%']);
      check('Pogrešna ruta i stari zapis','status i prethodni uređaj',[value(2),value(3).uredajId],[404,'P1']);
    } else if(id==='I14.3'){
      check('Dva prihvaćena ID-a','uređaj, vrijednost, očuvani identiteti',[value(0).uredajId,value(0).vrijednost,value(1).uredajId,value(1).vrijednost,value(0).id!==value(1).id],['P1',29,'P2',19.25,true]);
      const rejected=value(2);
      check('Odbijeni podatak, alarm i starost','usporedba broja redaka i očitanje u 09:14',[rejected[0],rejected[1]===rejected[2],value(3),value(4)],[400,true,true,120]);
    }
  }
  return result.map(r=>({...r,input:r.input+' · '+(r.pass?'prolazi':'odstupanje')}));
}
