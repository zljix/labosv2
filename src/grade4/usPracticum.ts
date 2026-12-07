import {scenarios,type Inputs,type Frame,type Scenario} from './scenarios';
import type {Draft} from './drafts';
import {matchesStepInputs} from './experiments';

interface Lesson {
  predict:string;
  observe:string;
  compare:string;
  independent:string;
  samples:Inputs[];
  probes:Scenario['probes'];
  repeat:(inputs:Inputs[])=>Inputs[];
}
const changeInput=(key:string,value:string|number|boolean)=>(rows:Inputs[])=>rows.map(r=>({...r,[key]:value}));
const append=(input:Inputs)=>(rows:Inputs[])=>[...rows,{...rows[rows.length-1],vrijeme:Number(rows[rows.length-1].vrijeme)+1000,...input}];
const same=(rows:Inputs[])=>rows.map(r=>({...r}));
const adc=(...codes:number[])=>codes.map(adc=>({adc}));
const edges=[{vrijeme:0,tipka:false},{vrijeme:100,tipka:true},{vrijeme:106,tipka:false},{vrijeme:110,tipka:true},{vrijeme:180,tipka:true},{vrijeme:300,tipka:false},{vrijeme:450,tipka:true}];
const tag=(vrijeme:number,oznaka:string)=>({vrijeme,oznaka});
const call=(uloga:string,radnja:string,povjerenje=true)=>({uloga,radnja,povjerenje});
const member=call('upravitelj','uključi'),reader=call('čitatelj','očitaj'),denied=call('čitatelj','uključi'),anon=call('anoniman','očitaj'),untrusted=call('upravitelj','uključi',false);
const permissions=[reader,denied,untrusted,anon,member,call('upravitelj','isključi')];
const lamp=(lux:number,prisutan:boolean,nacin='AUTO')=>({lux,prisutan,nacin});
export const usLessons:Record<string,Lesson>={
  'U1.1':{predict:'Za 12-bitni ADC nula znači 0 V, a kod 4095 znači 3,3 V. Koliki napon očekuješ pri kodu 2048?',observe:'Za tri ulaza usporedi očitani napon s izrazom 3,3 × kod / 4095.',compare:'Dodaj kod 1024. U tablici pronađi njegov napon i PWM izlaz.',independent:'Izaberi kod za približno 2,5 V i provjeri pogrešku procjene.',samples:adc(0,2048,4095),probes:[['Sredina raspona',1,'PWM',128]],repeat:append({adc:1024})},
  'U1.2':{predict:'Zasićenje ograničava izlaz na krajnju dopuštenu vrijednost. Što očekuješ za kod 4600?',observe:'Na trima točkama provjeri skaliranje na PWM od 0 do 255.',compare:'Dodaj 4600 i usporedi dva posljednja retka. Razlikuj sirovi ulaz od izlaza nakon ograničenja.',independent:'Usporedi i kod −1 s nulom. U programu označi granice koje daju isti izlaz.',samples:adc(0,2048,4095),probes:[['Gornji kraj',2,'PWM',255]],repeat:append({adc:4600})},
  'U2.1':{predict:'Uzlazni brid je prijelaz iz otpuštenog u pritisnuto stanje. Hoće li držanje tipke pri 180 ms povećati brojač?',observe:'Pronađi sve uzlazne bridove i razlikuj prihvaćeni pritisak od titranja pri 110 ms.',compare:'Dodaj otpuštanje i novi pritisak pa usporedi završni broj.',independent:'Dodaj još jedno uzastopno pritisnuto stanje. Objasni zašto brojač miruje.',samples:edges,probes:[['Dva prihvaćena pritiska',6,'broj',2]],repeat:r=>[...r,{...r.at(-1)!,vrijeme:Number(r.at(-1)!.vrijeme)+100,tipka:false},{...r.at(-1)!,vrijeme:Number(r.at(-1)!.vrijeme)+200,tipka:true}]},
  'U2.2':{predict:'Filtar uspoređuje vrijeme dvaju bridova. Hoće li razmak od 10 ms proći uz prag 30 ms? A uz 5 ms?',observe:'Pronađi prihvaćene bridove s početnim pragom od 30 ms.',compare:'Ponovi iste ulaze s vremenskim filtrom od 5 ms. Usporedi redak pri 110 ms.',independent:'Postavi prag na točno 10 ms pa pokreni zadani niz. Je li prag uključiv?',samples:edges,probes:[['Izlaz nakon držanja',4,'broj',1]],repeat:changeInput('filtar',5)},
  'U3.1':{predict:'Oznaka A je poznata. Model posebno provjerava vrijeme valjanosti. Kakve odluke očekuješ za A, nepoznatu oznaku i isteklu A?',observe:'Usporedi odluku i kut serva, uključujući korak bez novog očitanja.',compare:'Produži valjanost do 6000 ms. Provjeri je li se promijenila samo odluka za kasno očitanu A.',independent:'Ispitaj oznaku A točno na kraju valjanosti i 1 ms poslije.',samples:[tag(100,'A'),tag(1000,'bez očitanja'),tag(1200,'?'),tag(5100,'A')],probes:[['Istekla oznaka',3,'odluka','isteklo']],repeat:changeInput('vrijedi',6000)},
  'U3.2':{predict:'Vrijeme valjanosti oznake i trajanje otključavanja dvije su različite postavke. Kada se servo vraća ako oznaka stigne pri 100 ms i otključavanje traje 800 ms?',observe:'Provjeri stanje pri 899 i 900 ms bez ponovnog čitanja oznake.',compare:'Ponovi niz uz trajanje 1200 ms. Pronađi oba trenutka zaključavanja.',independent:'Zadaj trajanje 500 ms. Dodaj korake neposredno prije i na isteku.',samples:[tag(100,'A'),...[899,900,1299,1300].map(t=>tag(t,'bez očitanja'))],probes:[['Zaključano na isteku',2,'otvoreno',false]],repeat:changeInput('trajanje',1200)},
  'U4.1':{predict:'Identitet, ovlast i povjerenje u vezu zasebni su uvjeti. Za svaku od triju provjera odredi očekivanu odluku.',observe:'U zapisu pronađi anoniman zahtjev, naredbu čitatelja i vezu bez potvrđenog povjerenja. U plan upiši posljedicu, mjeru i kriterij provjere.',compare:'Ponovi zahtjeve s potvrđenim povjerenjem. Utvrdi gdje ta jedna promjena može omogućiti radnju.',independent:'Poredaj tri mjere po važnosti za svoj model i obrazloži prvi izbor u zaključku.',samples:[anon,denied,untrusted],probes:[['Zahtjev bez identiteta',0,'odluka','odbijeno']],repeat:changeInput('povjerenje',true)},
  'U5.1':{predict:'Identitet govori tko šalje zahtjev, a uloga što smije učiniti. Smije li čitatelj uključiti relej koji može očitati?',observe:'Usporedi očitanje i upravljanje uz potvrđenu vezu. Poveži svaku odluku sa stanjem releja.',compare:'Zadrži radnje, a svim zahtjevima dodijeli ulogu upravitelja. Pronađi prvu novu dopuštenu radnju.',independent:'Ispitaj isključenje dok je relej već uključen, jednom kao čitatelj i jednom kao upravitelj.',samples:[reader,denied,member,call('čitatelj','isključi')],probes:[['Čitatelj ne upravlja',1,'odluka','odbijeno']],repeat:changeInput('uloga','upravitelj')},
  'U5.2':{predict:'U modelu potvrda certifikata označava povjerenje u vezu. Je li sama potvrda dovoljna za naredbu čitatelja?',observe:'Za upravitelja i čitatelja usporedi istu naredbu na potvrđenoj i nepotvrđenoj vezi. Usporedi stupac s fazom odluke te stanje prije i nakon zahtjeva. Samo odobreno očitanje vraća korisniku stanje.',compare:'Ponovi sva četiri slučaja sa zahtjevom za očitanje. Odvoji učinak promjene radnje od učinka povjerenja.',independent:'Na potvrđenoj vezi promijeni samo ulogu. Sastavi pravilo koje objašnjava sva četiri slučaja.',samples:[member,untrusted,denied,call('čitatelj','uključi',false)],probes:[['Nepotvrđena veza',1,'odluka','odbijeno']],repeat:changeInput('radnja','očitaj')},
  'U6.1':{predict:'Politika je skup pravila za pojedini zahtjev. Hoće li početni program provjeriti sve uvjete koji su navedeni u planu?',observe:'Prema rednom broju zahtjeva zapiši ulogu, radnju i opaženu odluku. Posebno provjeri treći zahtjev.',compare:'U početnom programu na mjestu označenog uvjeta poveži dozvolu s u.povjerenje. Ponovi iste zahtjeve i usporedi dnevnik.',independent:'Dodaj zahtjev čitatelja za očitanje na potvrđenoj vezi. Dokaži da se očekivani rad nastavlja.',samples:permissions,probes:[['Potvrđena naredba upravitelja',4,'odluka','dopušteno']],repeat:same},
  'U6.2':{predict:'Ako se mijenja samo politika, koji bi redak dnevnika trebao dobiti novu odluku?',observe:'Zabilježi referentni niz prije izmjene programa. Prati i redove u kojima se zadržalo prethodno stanje releja.',compare:'Dopuni uvjet dozvole provjerom u.povjerenje. Ponovi izvorne zahtjeve bez promjene redoslijeda ili vremena.',independent:'Iz obaju dnevnika izdvoji promijenjenu odluku i primjer dopuštenog upravljanja nakon izmjene.',samples:permissions,probes:[['Anoniman zahtjev',3,'odluka','odbijeno']],repeat:same},
  'U6.3':{predict:'Nakon primjene politike mora ostati moguć cijeli dopušteni postupak. Predvidi izlaz nakon redoslijeda uključi, očitaj, isključi.',observe:'Zabilježi polazni niz. Provjeri koji zahtjev početni program obrađuje bez potrebne potvrde.',compare:'Dopuni uvjet dozvole s u.povjerenje i ponovi isti niz za B.',independent:'Ručno izvedi novi redoslijed upravitelj uključi, čitatelj očitaj, upravitelj isključi. Za svaki zapiši odluku i izlaz.',samples:[untrusted,member,reader,call('upravitelj','isključi')],probes:[['Dopušteno isključenje',3,'relej',false]],repeat:same},
  'U7.1':{predict:'Za učionicu je zadani prag 200 lx, za skladište 150 lx. U kojem će se prostoru pri 180 lx uključiti automatska rasvjeta?',observe:'Za učionicu predvidi učinak prisutnosti, osvjetljenja i ručnog preuzimanja. Zadaj mjerljiv kriterij za svaki uvjet.',compare:'Ponovi iste podražaje u skladištu s pragom 150 lx. Usporedi relej pri 180 lx.',independent:'Odaberi prostor. Upiši dopušteno kašnjenje i koristi vrijeme uzorka kao razlučivost modela.',samples:[lamp(180,true),lamp(180,false),lamp(230,true),lamp(230,true,'UKLJ')],probes:[['Ručna naredba',3,'relej',true]],repeat:r=>r.map(u=>({...u,prostor:'skladište',prag:150}))},
  'U8.1':{predict:'Koji ulaz treba zadržati stalnim da bi izdvojio učinak osvjetljenja?',observe:'Zadrži prisutnost i promijeni osvjetljenje preko praga. Uoči pri kojem ulazu relej mijenja stanje.',compare:'Zadrži 150 lx i ispitujući samo prisutnost usporedi novu tablicu s prvom.',independent:'Pri istom osvjetljenju i prisutnosti ponovi korak. Provjeri ponovljivost izlaza.',samples:[lamp(150,true),lamp(250,true),lamp(150,true)],probes:[['Svjetliji prostor',1,'relej',false]],repeat:r=>r.map((u,i)=>({...u,lux:150,prisutan:i!==1 && i!==2}))},
  'U8.2':{predict:'Automatika uključuje relej kada je osoba prisutna i prostor taman. Predvidi izlaz za četiri kombinacije.',observe:'U tablici provjeri četiri kombinacije uz prag 200 lx i način AUTO.',compare:'Spusti prag na 100 lx i ponovi iste četiri kombinacije. Izdvoji redak koji mijenja izlaz.',independent:'Provjeri prisutnost na točnom pragu. Objasni koristi li program strogu usporedbu.',samples:[lamp(150,false),lamp(150,true),lamp(250,false),lamp(250,true)],probes:[['Prisutnost u tamnijoj prostoriji',1,'relej',true]],repeat:changeInput('prag',100)},
  'U8.3':{predict:'Ručni način ima prioritet. Hoće li povratak u AUTO zadržati zadnje ručno stanje ili ponovno čitati oba ulaza?',observe:'Prati AUTO, ručno uključenje i povratak u AUTO uz isti svijetli prostor.',compare:'Ponovi redoslijed uz 100 lx. Usporedi oba povratka u AUTO.',independent:'Ispitaj ručno isključenje u tamnoj zauzetoj prostoriji i povratak u AUTO pri točno 200 lx.',samples:[lamp(250,true),lamp(250,true,'UKLJ'),lamp(250,true),lamp(250,true,'ISKLJ'),lamp(250,true)],probes:[['Ručno uključenje',1,'relej',true],['Povratak u AUTO',2,'relej',false]],repeat:changeInput('lux',100)}
};
const fields:Record<string,[string,string][]> = {
 U1:[['adc','ADC kod'],['napon_V','Napon (V)'],['PWM','PWM (0–255)']],
 U2:[['tipka','Tipkalo'],['filtar','Filtar (ms)'],['brid','Uzlazni brid'],['prihvat','Prihvaćen'],['broj','Brojač'],['razmak_ms','Razmak (ms)']],
 U3:[['oznaka','Oznaka'],['vrijedi','Valjana do (ms)'],['trajanje','Trajanje (ms)'],['odluka','Odluka'],['servo_stupnjevi','Servo (°)']],
};
const policyFields:[string,string][]=[['uloga','Uloga'],['radnja','Radnja'],['povjerenje','Povjerenje'],['odluka','Odluka'],['relej','Relej']];
const trustTraceSource = `function korak(u, s) {
  const prije = Boolean(s.relej);
  let faza = "dopuštena radnja";
  if (!u.povjerenje) faza = "provjera povjerenja";
  else if (u.uloga === "anoniman") faza = "provjera identiteta";
  else if (u.uloga !== "upravitelj" && !(u.uloga === "čitatelj" && u.radnja === "očitaj"))
    faza = "provjera ovlasti";
  const dopusteno = faza === "dopuštena radnja";
  if (dopusteno && u.radnja !== "očitaj") s.relej = u.radnja === "uključi";
  const relej = Boolean(s.relej);
  const odgovor = dopusteno && u.radnja === "očitaj" ? (relej ? "uključen" : "isključen") : "bez podatka o stanju";
  return {odluka: dopusteno ? "dopušteno" : "odbijeno", faza, prije, relej, odgovor};
}`;
const trustColumns: [string,string][] = [
  ...policyFields.slice(0, 3), ['faza','Faza odluke'], ['odluka','Odluka'],
  ['prije','Relej prije'], ['relej','Relej poslije'], ['odgovor','Stanje vraćeno korisniku'],
];
const lightFields:[string,string][]=[['prostor','Prostor'],['lux','Osvijetljenost (lx)'],['prisutan','Prisutnost'],['nacin','Način'],['prag','Prag (lx)'],['relej','Relej']];
export const planRows:Record<string,string[]>={'U4.1':['Identitet','Ovlast','Povjerenje u vezu'],'U7.1':['Prag osvjetljenja','Uvjet prisutnosti','Ručno preuzimanje']};
export function usScenario(id:string):Scenario {
 const base=scenarios[id.split('.')[0]], lesson=usLessons[id];
 return {...base,source:id==='U5.2'?trustTraceSource:base.source,samples:lesson.samples,probes:lesson.probes};
}
export function usEvidence(id:string){
 const topic=id.split('.')[0], keys=id==='U5.2'?trustColumns:fields[topic]??(['U4','U5','U6'].includes(topic)?policyFields:lightFields);
 const cell=(value:unknown)=>value===true?'da':value===false?'ne':String(value??'—');
 return {columns:['Vrijeme (ms)',...keys.map(k=>k[1])],
  row:(f:Frame)=>[cell(f.input.vrijeme),...keys.map(([k])=>cell(f.output[k]??f.input[k]))],
  read:(d:Draft,slot:'A'|'B')=>{const e=d.experiments?.[slot],r=(slot==='A'?d.fieldA:d.fieldB)??[];return e?.kind==='koraci' && matchesStepInputs(r,e.inputs)?r:[];},
  keys:['fieldA','fieldB'] as const,label:'ulazi i odziv',caption:'Ulazi i odziv'};
}
