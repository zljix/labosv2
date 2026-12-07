// Shared course definitions and starters for the R5 editor and the private school catalogue.
import { course } from '../legacy/r4/course';
import { starterProgram } from '../legacy/r4/exercises';
import { r5ReferenceProgram, r5ReferenceWires } from './packing-r5';
import { r5ExerciseIds, type R5ExerciseId, type R5Project } from '../adapters/versioned-project';

export const r5Lessons:Record<R5ExerciseId,{A:string;B:string;extra:string}>={
  PLC01:{A:'Pritisni, zadrži i otpusti START. Očitaj I1, Q1 i H1.',B:'Isključi S0, prekini povrat H1 i ponovi isti niz.',extra:'Vrati povrat i provjeri drugi pritisak.'},
  PLC02:{A:'Pokreni, otpusti START i zaustavi. Prati samodržanje.',B:'Drži START, pritisni i otpusti STOP. Provjeri da nema ponovnog starta.',extra:'Odvojeno provjeri pogrešnu adresu START-a i otvoren povrat H1.'},
  PLC03:{A:'Ispitaj sva četiri para S1/S2 uz AND, OR i NOT.',B:'Promijeni samo OR u AND i ponovi iste ulaze.',extra:'Na ispravnom programu odspoji povrat H2.'},
  PLC04:{A:'Uz TON 3000 ms i TOF 2000 ms zadrži S1 najmanje četiri sekunde.',B:'Ponovi s kratkim pritiskom; zatim ispitaj TON 1500 ms.',extra:'Ispitaj ponovno uključivanje za vrijeme odgode TOF-a.'},
  PLC05:{A:'Ispitaj tri odvojena pritiska S1 i RESET na S2.',B:'Usporedi jedan dugi pritisak i tri kratka pritiska.',extra:'Promijeni PV na 4 i provjeri prekid reseta.'},
  PLC10:{A:'Nakon potvrde kutije 2 s pokreni i izbroji tri komada.',B:'Zaustavi nakon drugog komada, zadrži B1 i nastavi novim START-om.',extra:'Ispitaj gubitak kutije, ACK, RESET i ručni JOG.'},
};

export function createR5Project(exercise:R5ExerciseId,language:R5Project['language'],example=false):R5Project{
  const program=example||exercise==='PLC10'?r5ReferenceProgram(exercise):starterProgram(exercise);
  let wires=example?r5ReferenceWires(exercise):[];
  if(!example&&exercise==='PLC10'){
    const decisions=new Set(['M6','Q1','Q2']);
    for(const r of program.lad)if(r.action==='OUT'&&decisions.has(r.target))r.groups=[];
    for(const b of program.fbd)if(b.kind==='OUT'&&decisions.has(b.tag))b.inputs=[null];
    wires=r5ReferenceWires(exercise).filter(([a])=>!/^Q[1-4]\.2$/.test(a));
  }
  return {format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,engineVersion:'2.0.0',scanMs:100,
    exercise,language,program,wires,prediction:{output:'',lamp:'',terminal:''},events:[]};
}

export const r5Minutes=90;
export const r5LessonSteps=[
  {minutes:10,title:'Kontekst i predviđanje',activity:'Predvidi ulaz, naredbu PLC-a i opaženi odziv.'},
  {minutes:20,title:'Spajanje i izrada programa',activity:'Isključi S0 prije promjene vodova. Izradi program u dodijeljenom jeziku.'},
  {minutes:25,title:'Pokus A',activity:'Izvedi osnovni slijed i spremi A.'},
  {minutes:20,title:'Pokus B',activity:'Promijeni samo zadani uvjet, ponovi mjerenje i spremi B.'},
  {minutes:10,title:'Dijagnostika i neovisna provjera',activity:'Razlikuj izlazni bit od stvarnog stanja trošila. Vrati osnovno rješenje.'},
  {minutes:5,title:'Predaja',activity:'Spremi JSON, oba traga i zaključak. Provjeri školsku reviziju.'},
] as const;
const tasks:Record<R5ExerciseId,string>={
  "PLC01": "Spoji START na I1 (%I0.0), H1 preko Q1 (%Q0.0). Usporedi I1, Q1 i H1 prije, tijekom i nakon pritiska. Ponovi uz prekinuti povrat H1.",
  "PLC02": "Izvedi E-06 sa sedam vodova. STOP ima prednost. Nakon STOP-a zadržani START ne smije pokrenuti pogon; otpusti i ponovno pritisni START. Izvedi u LAD-u ili FBD-u.",
  "PLC03": "Spoji S1 na I1 i S2 na I2. Za H1 primijeni AND, za H2 OR, a za H3 negaciju I1. Ispitaj četiri kombinacije te zamijeni OR uvjetom AND.",
  "PLC04": "Poveži S1 na I1, H1 na Q1 i H2 na Q2. TON 3000 ms, TOF 2000 ms. Ispitaj dugi i kratki pritisak, rubove odgoda i ponovni uvjet.",
  "PLC05": "Spoji S1 na I1, S2 na I2 i H1 preko Q1. CTU s PV=3; usporedi tri brida s jednim dugim pritiskom i resetom.",
  "PLC10": "B1 je na I8 (%I0.7). SW1 bira AUTO. Kutija mora biti prisutna 2 s prije novog START-a. STOP zaustavlja bez brisanja CV; novi START nastavlja seriju bez dvostrukog brojanja B1. Gubitak kutije uzrokuje alarm. HMI ACK utišava BZ, RESET priprema novu seriju. U ručnom načinu S1 daje jedan pomak po bridu, bez aktivnog alarma ili reseta."
};
export const r5Course=r5ExerciseIds.map(id=>{
  const legacy=course.find(x=>x.id===id)!;
  return {...legacy,id,task:tasks[id],minutes:r5Minutes, ...r5Lessons[id]};
});
export function r5SchoolMatch(value:R5Project,baseline:R5Project,target:string){
  return value.model===baseline.model&&value.version===baseline.version&&value.rubric===baseline.rubric&&
    value.engineVersion===baseline.engineVersion&&value.scanMs===baseline.scanMs&&value.exercise===baseline.exercise&&
    (target==='plc-choice'||target==='plc-'+value.language.toLowerCase());
}
