import {pilotChecks,createPilotRecord,importPilotRecord,pilotSamples,phases,phaseTotal,measuredSample,pilotProblems} from './pilot-record.mjs';
const form=document.querySelector('#pilot'),status=document.querySelector('#status');
const options={lessons:[...form.elements.lesson.options].map(o=>o.value),appVersion:form.dataset.appVersion};
let dirty=false;
form.addEventListener('input',()=>{dirty=true;});form.addEventListener('change',()=>{dirty=true;});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
const values=()=>{const data=Object.fromEntries(new FormData(form));for(const key of pilotChecks)data[key]=form.elements[key].checked;return data;};
const field=name=>form.elements.namedItem(name);
function configure(){
 const sample=pilotSamples.find(s=>s.key===field('lesson').value);
 const targets=sample?.targets??['micropython','s3-cpp','uno','nano'];
 for(const option of field('target').options)option.disabled=!targets.includes(option.value);
 if(!targets.includes(field('target').value))field('target').value=targets[0];
 document.querySelector('#phases').hidden=!sample;
 field('minutes').readOnly=!!sample;
 if(sample)displayDuration();
}
function displayDuration(){
 const total=phaseTotal(values());
 field('minutes').value=total??'';
 document.querySelector('#duration-status').textContent=total===null?'Ukupno trajanje čeka sva četiri unosa.':
   total+' min ukupno. '+(total>90?'Prelazi 90 minuta za '+Number((total-90).toFixed(1))+' min. Zabilježi problematičan korak, doradi uputu i ponovi mjerenje.':'Unutar 90 minuta.');
}
field('lesson').addEventListener('change',()=>{field('minutes').value='';configure();});
for(const k of Object.keys(phases))field(k).addEventListener('input',displayDuration);
configure();
function save(draft=false){
 try{
  const data=values();if(draft)data.outcome='unconfirmed';
  const record=createPilotRecord(data,options),url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=draft?'ESP32_Lab_Pilot_Nacrt.json':'ESP32_Lab_Pilot_Zapis.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  if(draft)form.elements.outcome.value='unconfirmed';
  dirty=false;
  status.textContent=record.classification==='draft'?'Preuzet je nacrt. Pilot nije potvrđen.':record.classification==='pupil'?'Preuzet je ručni zapis učeničkog pilota. Unesene tvrdnje nisu automatski potvrđene.':record.classification==='device'?'Preuzet je zapis provjere uređaja. Učenički pilot ostaje zaseban.':'Preuzet je razvojni zapis. Ne potvrđuje učenički pilot.';
 }catch(error){status.textContent=error.message;status.focus();}
}
document.querySelector('#save').onclick=()=>save();document.querySelector('#draft').onclick=()=>save(true);
document.querySelector('#print').onclick=()=>window.print();
document.querySelector('#restore').onclick=()=>document.querySelector('#record-file').click();
document.querySelector('#record-file').onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 try{
  if(file.size>131072)throw Error('Datoteka zapisa smije imati najviše 128 KiB.');
  const record=importPilotRecord(await file.text(),options.lessons);
  if(dirty&&!window.confirm('Uvoz će zamijeniti unesena opažanja. Najprije preuzmi nacrt ako ih želiš sačuvati. Nastaviti s uvozom?'))return;
  form.reset();
  for(const [name,value]of Object.entries(record.observations)){const field=form.elements[name];if(pilotChecks.includes(name))field.checked=value;else field.value=value;}
  configure();dirty=false;status.textContent='Uvezen je zapis. Provjeri inačicu, vrstu zapisa i opažanja prije nastavka.'+(record.sourceVersion===2?' Stariji zapis nema oznaku vrste ni načina offline pokusa; odaberi ih prema stvarnom pokusu.':'');
 }catch(error){status.textContent=error.message;status.focus();}
 finally{event.target.value='';}
};

function displaySample(records){
 const table=document.querySelector('#sample-results');
 table.replaceChildren();
 for(const sample of pilotSamples){
   const all=records.filter(r=>r.lesson===sample.key);
   const completed=all.map(measuredSample).filter(Boolean);
   const blocked=all.filter(r=>r.outcome==='blocked').length;
   const tr=table.insertRow();
   for(const value of [sample.label,completed.length,completed.filter(r=>r.minutes>90).length,
       completed.filter(r=>r.round==='repeat').length,blocked])tr.insertCell().textContent=String(value);
   if(all.length){
     const details=document.createElement('details'),summary=document.createElement('summary');
     summary.textContent='Opažanja po pokušaju';details.append(summary);
     for(const r of all){
       const line=document.createElement('p');
       line.textContent=[r.date,r.participant,r.round==='repeat'?'Ponovljeno':'Prvo',r.outcome==='blocked'?'Prekinuto':'Dovršeno',
         Object.entries(phases).map(([k,label])=>label+' '+r[k]+' min').join(' · '),'Ukupno '+r.minutes+' min',
         r.helpStep,r.assistance,r.issues,r.revisionNote].filter(Boolean).join(' · ');
       details.append(line);
     }
     tr.cells[0].append(details);
   }
 }
}
displaySample([]);
const summaryStatus=document.querySelector('#summary-status');
summaryStatus.textContent='Za pregled učitaj spremljene učeničke zapise.';
let selection=0;
document.querySelector('#sample-files').onchange=async e=>{
 const files=Array.from(e.target.files),token=++selection,seen=new Set(),records=[],invalid=[];
 let skipped=0;
 for(const f of files){
   try{
     if(f.size>131072)throw Error('Zapis prelazi 128 KiB.');
     const raw=await f.text(),r=importPilotRecord(raw,options.lessons).observations;
     if(!pilotSamples.some(s=>s.key===r.lesson)||r.recordKind!=='pupil'||r.outcome==='unconfirmed'){skipped++;continue;}
     const problems=pilotProblems(r);if(problems.length)throw Error(problems.join(' '));
     const key=JSON.stringify([JSON.parse(raw).recordedAt,r]);
     if(seen.has(key)){skipped++;continue;}
     seen.add(key);records.push(r);
   }catch(error){invalid.push(f.name+' · '+error.message);}
 }
 if(token!==selection)return;
 displaySample(records);
 const measured=new Set(records.filter(measuredSample).map(r=>r.lesson));
 summaryStatus.textContent='Dvosati s dovršenim mjerenjem: '+measured.size+' / '+pilotSamples.length+'. Učeničkih zapisa u pregledu: '+records.length+'. Preskočeno: '+skipped+'. '+invalid.join(' ');
};
