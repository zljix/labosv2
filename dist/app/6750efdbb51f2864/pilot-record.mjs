// MIT. A record contains manually entered observations, never certified evidence.
export const pilotChecks=['concepts','circuit','code','feedback','stop','recovery','submission','review','keyboard','offline'];
const temperaturePlan={
 reading:{minutes:10,task:'Predviđanje za četiri očitanja.'},
 execution:{minutes:20,task:'Pokus A i provjera očitanja u tablici i na grafu.'},
 independent:{minutes:50,task:'Provjera granica (15 min), pokus B (20 min) i tumačenje razlike (15 min).'},
 handover:{minutes:10,task:'Preuzimanje i provjera zapisnika te predaja.'},
};
const iot2Plan={
 reading:{minutes:10,task:'Upoznaj prizor i zapiši predviđanje.'},
 execution:{minutes:40,task:'Prođi riješeni primjer (15 min) i pokus A (25 min). Spremi prvi trag do 45. minute.'},
 independent:{minutes:25,task:'Promijeni jedno pravilo i ponovi iste ulaze u pokusu B.'},
 handover:{minutes:15,task:'Pokreni neovisnu provjeru, usporedi očitanja, obrazloži razliku i predaj rad.'},
};
export const pilotSamples=[
 {key:'iot/C1-01',label:'C1-01 · Početni dvosat i reakcija modela',targets:['micropython','s3-cpp']},
 {key:'iot/V2.1',label:'V2.1 · HTTP zahtjev i odgovor',targets:['micropython','s3-cpp']},
 {key:'iot/V4.2',label:'V4.2 · Vlastita biblioteka',targets:['micropython','s3-cpp']},
 {key:'iot2/I6.1',label:'I6.1 · Prijenos projekta iz I5.3',targets:['web-project']},
 {key:'iot2/Z2.2',label:'IoT 2 · Z2.2 · Očitanja temperature',targets:['temperature-series'],plan:temperaturePlan},
 {key:'us2/Z2.2',label:'US 2 · Z2.2 · Očitanja temperature',targets:['temperature-series'],plan:temperaturePlan},
 {key:'iot2/Z2.5',label:'IoT 2 · Z2.5 · Trajanje prekoračenja temperature',targets:['temperature-series'],plan:iot2Plan},
 {key:'iot2/Z4.3',label:'IoT 2 · Z4.3 · Energija i isporuka na zadanoj ruti',targets:['network-link'],plan:iot2Plan},
 {key:'iot2/I4.3',label:'IoT 2 · I4.3 · Migracija i stari izvještaj',targets:['web-project'],plan:iot2Plan},
 {key:'iot2/I7.5',label:'IoT 2 · I7.5 · Dva klijenta i inačica zapisa',targets:['web-project'],plan:iot2Plan},
 {key:'iot2/I14.3',label:'IoT 2 · I14.3 · Primopredaja dvjema smjenama',targets:['web-project'],plan:iot2Plan},
 {key:'us2/U8.5',label:'US 2 · U8.5 · Obnavljanje roka rasvjete',targets:['lighting'],plan:iot2Plan},
 {key:'urs-lv/LV03',label:'URS LV03 · LM35 i DS18B20, promjene P1–P3',targets:['nano']},
 {key:'plc-r4/PLC01',label:'PLC01 · Panel i ciklus',targets:['plc-lad','plc-fbd']},
];
const archivedSample = {key:'iot2/S-Z1.1', targets:['physical']};
export const phases={reading:'Čitanje upute i predviđanje',execution:'Vođeno izvođenje',independent:'Samostalni rad',handover:'Predaja i provjera primitka'};
function observedMinutes(value){
 if(typeof value!=='string'||!/^\d+(?:[.,]\d)?$/.test(value))return null;
 const n=Number(value.replace(',','.'));
 return n<=1000?n:null;
}
export function phaseTotal(data){
 const values=Object.keys(phases).map(key=>observedMinutes(data[key]));
 if(values.includes(null))return null;
 return values.reduce((sum,n)=>sum+Math.round(n*10),0)/10;
}
export function phaseDifference(value,planned){
 const minutes=observedMinutes(value);
 return minutes===null?null:(Math.round(minutes*10)-planned*10)/10;
}
const limits={participant:80,date:10,appVersion:80,computer:300,browser:200,minutes:10,assistance:6000,issues:6000,measurements:6000,conclusion:6000};
const choices={recordKind:['unselected','pupil','device','development'],input:['Miš i tipkovnica','Samo tipkovnica','Dodir'],target:['micropython','s3-cpp','uno','nano','plc-lad','plc-fbd','web-project','physical','temperature-series','network-link'],peer:['none','micropython','s3-cpp','uno','nano'],outcome:['unconfirmed','independent','assisted','blocked'],offlineMethod:['untried','pwa','local-http']};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function pilotObservations(input,lessons,readArchive=false){
 if(!object(input))throw Error('Zapis nema objekt opažanja.');
 const result={};
 for(const [key,max]of Object.entries(limits)){
  const value=input[key]??'';
  if(typeof value!=='string'||value.length>max)throw Error('Nevaljano polje: '+key+'.');
  result[key]=value;
 }
 for(const [key,values]of Object.entries(choices)){
  const value=input[key]??(key==='recordKind'?'unselected':key==='offlineMethod'?'untried':undefined);
  if(!values.includes(value))throw Error('Nepodržana vrijednost: '+key+'.');
  result[key]=value;
 }
 const archived = input.lesson === archivedSample.key;
 if(typeof input.lesson!=='string'||(archived ? !readArchive : !lessons.includes(input.lesson)))throw Error('Nepoznata vježba ili varijanta.');
 result.lesson=input.lesson;
 const sample=archived ? archivedSample : pilotSamples.find(s=>s.key===input.lesson);
 if(!sample&& !['micropython','s3-cpp','uno','nano'].includes(result.target))throw Error('Odabrani cilj ne pripada ovoj vježbi.');
 if(sample){
   if(!sample.targets.includes(result.target))throw Error('Cilj ne pripada odabranom dvosatu.');
   for(const k of Object.keys(phases)){
     const v=input[k]??'';
     if(typeof v!=='string'||(v!==''&&observedMinutes(v)===null))throw Error('Provjeri minute za fazu '+phases[k]+'.');
     result[k]=v.replace(',','.');
   }
   for(const [k,max] of [['helpStep',300],['revisionNote',1000]]){
     const v=input[k]??'';if(typeof v!=='string'||v.length>max)throw Error('Provjeri opis koraka ili dorade.');result[k]=v;
   }
   result.round=input.round??'initial';
   if(!['initial','repeat'].includes(result.round))throw Error('Odaberi prvo ili ponovljeno mjerenje.');
   const total=phaseTotal(result);result.minutes=total===null?'':String(total);
 }
 for(const key of pilotChecks){if(input[key]!==undefined&&typeof input[key]!=='boolean')throw Error('Nevaljana potvrda koraka: '+key+'.');result[key]=input[key]??false;}
 if(result.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(result.date)||!Number.isFinite(Date.parse(result.date))||new Date(result.date).toISOString().slice(0,10)!==result.date))throw Error('Datum nije valjan kalendarski dan.');
 if(result.minutes&&(!/^\d+(\.\d+)?$/.test(result.minutes)||Number(result.minutes)>1000))throw Error('Trajanje mora biti od 0 do 1000 minuta.');
 return result;
}
export function pilotProblems(data){
 if(data.outcome==='unconfirmed')return [];
 const errors=[];
 if(data.recordKind==='unselected')errors.push('Odaberi je li zapis učenički pilot, provjera uređaja ili razvojni pregled.');
 for(const [key,label]of [['date','datum'],['appVersion','inačicu otvorene aplikacije'],['computer','računalo i OS'],['browser','preglednik i verziju'],['minutes','trajanje'],['conclusion','zaključak']])if(!data[key].trim())errors.push('Upiši '+label+'.');
 if(data.recordKind==='pupil'&&!data.participant.trim())errors.push('Upiši oznaku učenika bez imena.');
 if(data.outcome==='assisted'&&!data.assistance.trim())errors.push('Opiši pruženu pomoć.');
 if(data.outcome==='blocked'&&!data.issues.trim())errors.push('Opiši problem koji je blokirao rad.');
 if(pilotSamples.some(s=>s.key===data.lesson)){
   if(phaseTotal(data)===null||phaseTotal(data)<=0)errors.push('Za mjerenje unesi sve četiri faze i ukupno trajanje veće od nule.');
   if(['assisted','blocked'].includes(data.outcome)&&!data.helpStep.trim())errors.push('Navedi oznaku ili točan korak na kojem je trebala pomoć ili je rad zaustavljen.');
   if(data.round==='repeat'&&!data.revisionNote.trim())errors.push('Za ponovljeno mjerenje navedi što se promijenilo od prvog pokušaja.');
 }
 if(data.lesson==='radio/radio'&&data.peer==='none')errors.push('Za radio navedi cilj čvora B.');
 if(data.lesson!=='radio/radio'&&data.peer!=='none')errors.push('Drugi čvor odabire se samo za radio vježbu.');
 if(data.offline&&(data.offlineMethod==='untried'||!data.measurements.trim()))errors.push('Za potvrđen offline pokus odaberi način i opiši pripremu, isključenje mreže i novo otvaranje.');
 return errors;
}
export function createPilotRecord(input,{lessons,appVersion},recordedAt=new Date().toISOString()){
 const observations=pilotObservations(input,lessons),errors=pilotProblems(observations);
 if(errors.length)throw Error(errors.join('\n'));
 if(typeof appVersion!=='string'||appVersion.length>80||typeof recordedAt!=='string'||!Number.isFinite(Date.parse(recordedAt)))throw Error('Nevaljana inačica ili vrijeme zapisa.');
 return {format:'esp32-lab-pilot',version:pilotSamples.some(s=>s.key===observations.lesson)?4:3,generatedForVersion:appVersion,recordedAt,classification:observations.outcome==='unconfirmed'?'draft':observations.recordKind,observations};
}
export function importPilotRecord(text,lessons){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>131072)throw Error('Datoteka zapisa smije imati najviše 128 KiB.');
 let record;try{record=JSON.parse(text);}catch{throw Error('Datoteka nije valjan JSON zapis.');}
 if(!object(record)||record.format!=='esp32-lab-pilot'||![2,3,4].includes(record.version))throw Error('Nepodržan format ili inačica zapisa pilota.');
 if(typeof record.generatedForVersion!=='string'||record.generatedForVersion.length>80||typeof record.recordedAt!=='string'||!Number.isFinite(Date.parse(record.recordedAt)))throw Error('Nevaljani metapodaci zapisa.');
 const observations = pilotObservations(record.observations, lessons, true);
 if (observations.lesson === archivedSample.key) return {sourceVersion:record.version, observations, archived:true};
 return {sourceVersion:record.version, observations};
}

export function measuredSample(observations){
 if(!pilotSamples.some(s=>s.key===observations.lesson)||observations.recordKind!=='pupil'||
    !['independent','assisted'].includes(observations.outcome)||pilotProblems(observations).length)return null;
 return {minutes:phaseTotal(observations),round:observations.round};
}
