import {pilotChecks,createPilotRecord,importPilotRecord,pilotSamples,phases,phaseTotal,phaseDifference,measuredSample,pilotProblems} from './pilot-record.mjs';
const form=document.querySelector('#pilot'),status=document.querySelector('#status');
const options={lessons:[...form.elements.lesson.options].map(o=>o.value),appVersion:form.dataset.appVersion};
let dirty=false;
form.addEventListener('input',()=>{dirty=true;});form.addEventListener('change',()=>{dirty=true;});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
const values=()=>{const data=Object.fromEntries(new FormData(form));for(const key of pilotChecks)data[key]=form.elements[key].checked;return data;};
const field=name=>form.elements.namedItem(name);
const number=new Intl.NumberFormat('hr-HR',{maximumFractionDigits:1});
function signed(n){return (n>0?'+':'')+number.format(n)+' min';}
const selectedSample=()=>pilotSamples.find(s=>s.key===field('lesson').value);
function displayPlan(data){
 const plan=selectedSample()?.plan,section=document.querySelector('#phase-plan');
 section.hidden=!plan;
 if(!plan)return;
 const list=section.querySelector('dl');
 list.replaceChildren();
 for(const [key,step] of Object.entries(plan)){
   const title=document.createElement('dt'),detail=document.createElement('dd');
   title.textContent=phases[key]+' · plan '+step.minutes+' min';
   const delta=phaseDifference(data[key],step.minutes);
   detail.textContent=step.task+' '+(delta===null?'Čeka unos.':'Opaženo '+number.format(Number(data[key].replace(',','.')))+' min. Odstupanje '+signed(delta)+'.');
   list.append(title,detail);
 }
}
function configure(){
 const sample=selectedSample();
 const targets=sample?.targets??['micropython','s3-cpp','uno','nano'];
 for(const option of field('target').options)option.disabled=!targets.includes(option.value);
 if(!targets.includes(field('target').value))field('target').value=targets[0];
 document.querySelector('#phases').hidden=!sample;
 field('minutes').readOnly=!!sample;
 if(sample)displayDuration();
}
function displayDuration(){
 const data=values(),total=phaseTotal(data);
 displayPlan(data);
 field('minutes').value=total??'';
 document.querySelector('#duration-status').textContent=total===null?'Ukupno trajanje čeka sva četiri unosa.':
   number.format(total)+' min ukupno. '+(total>90?'Prelazi 90 minuta za '+number.format(total-90)+' min. Zabilježi problematičan korak, doradi uputu i ponovi mjerenje.':'Unutar 90 minuta.');
}
field('lesson').addEventListener('change',()=>{field('minutes').value='';configure();});
for(const k of Object.keys(phases))field(k).addEventListener('input',displayDuration);
const requestedSample=new URLSearchParams(location.search).get('dvosat');
if(pilotSamples.some(s=>s.key===requestedSample))field('lesson').value=requestedSample;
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
  if (record.archived) {
    const dialog = document.querySelector('#archived-pilot');
    const list = dialog.querySelector('dl');
    list.replaceChildren();
    for (const [name, value] of Object.entries(record.observations)) {
      if (value === '') continue;
      const control = field(name);
      const label = control?.labels?.[0];
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label ? Array.from(label.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim() : name;
      if (typeof value === 'boolean') detail.textContent = value ? 'Da' : 'Ne';
      else if (name === 'lesson') detail.textContent = 'Š-Z1.1 · Digitalizator';
      else if (name === 'target') detail.textContent = 'Fizička školska postaja';
      else detail.textContent = Array.from(control?.options ?? []).find(option => option.value === value)?.label ?? value;
      list.append(term, detail);
    }
    dialog.showModal();
    return;
  }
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
       line.textContent=[r.date,r.participant,r.round==='repeat'?'Ponovljeno':'Prvo',{blocked:'Prekinuto',assisted:'Dovršeno uz pomoć',independent:'Dovršeno samostalno'}[r.outcome],
         Object.entries(phases).map(([k,label])=>label+' '+r[k]+' min').join(' · '),'Ukupno '+r.minutes+' min',
         r.helpStep,r.assistance,r.issues,r.revisionNote,r.conclusion].filter(Boolean).join(' · ');
       if(sample.plan){
         const delays=Object.entries(sample.plan).flatMap(([key,step])=>{
           const difference=phaseDifference(r[key],step.minutes);
           return difference>0?[phases[key]+' '+signed(difference)]:[];
         });
         line.textContent+=' · '+(delays.length?'Iznad plana po fazama: '+delays.join(', '):'Sve unesene faze unutar plana.');
       }
       details.append(line);
     }
     if(sample.plan){
       const counts=document.createElement('p');
       const independent=all.filter(r=>r.outcome==='independent'&&phaseTotal(r)<=90).length;
       const assisted=all.filter(r=>r.outcome==='assisted').length;
       counts.textContent='Samostalno do 90 min: '+independent+'. Dovršeno uz pomoć: '+assisted+'.';
       tr.cells[0].append(counts);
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
