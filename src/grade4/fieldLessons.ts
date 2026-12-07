import {freshness,sampleAge} from './p1Workshop';
import {scenarios,type Scenario,type Inputs,type Frame} from './scenarios';
import type {Draft} from './drafts';
import {matchesStepInputs} from './experiments';

export type FieldId='Z1.1'|'Z1.2'|'Z6.1'|'Z6.2'|'Z6.3'|'Z6.4';
export const isFieldLesson=(id:string):id is FieldId=>['Z1.1','Z1.2','Z6.1','Z6.2','Z6.3','Z6.4'].includes(id);
const soilSource=`// Mokra referenca odgovara 100 %, a suha 0 % relativne vlage u ovom modelu.
function korak(u, s) {
  if (u.suho === u.mokro) throw Error("Odaberi različite referentne točke.");
  const omjer = (u.suho - u.adc) / (u.suho - u.mokro);
  const vlaga = Math.round(100 * Math.max(0, Math.min(1, omjer)));
  const prag = u.prag ?? 25;
  if (u.mreza) s.uzorak = {id: "T-" + u.vrijeme, vrijeme: u.vrijeme, vlaga: vlaga};
  return {vlagaTla_posto: vlaga, lokalniAlarm: vlaga < prag, isporuka: u.mreza,
    zadnjePrimljeno_ms: s.uzorak?.vrijeme ?? null, preglednik: s.uzorak ?? null};
}`;
export function fieldScenario(id:FieldId):Scenario {
  if(id.startsWith('Z1')){
    const edge=id==='Z1.2';
    return {...scenarios.Z1,
      samples:edge?[{x:265,y:100},{x:285,y:100}]:[{x:160,y:115},{x:250,y:115},{x:251,y:115}],
      probes:edge?[['Nakon proširenja x = 265 je u zoni',0,'zona',true],['x = 285 ostaje izvan zone',1,'zona',false]]:
        [['Središte uključuje relej',0,'relej',true],['Uključivi rub je u zoni',1,'zona',true],['Vanjski dodir čuva isključen relej',2,'relej',false]]};
  }
  const adc=id==='Z6.1'?[1000,3000,2000]:id==='Z6.2'?[2300,2480,2500,2520,2700]:
    [1400,1400,2800,2000,2400];
  const probes:Scenario['probes']=id==='Z6.1'?[['Mokro očitanje',0,'vlagaTla_posto',100],['Suho očitanje',1,'vlagaTla_posto',0],['Sredina raspona',2,'vlagaTla_posto',50]]:
    id==='Z6.2'?[['Na pragu 25 % alarm miruje',2,'lokalniAlarm',false],['Ispod 25 % alarm se uključuje',3,'lokalniAlarm',true]]:
    [['Suhi uzorak uključuje alarm',2,'lokalniAlarm',true],['Posljednji primljeni uzorak u osnovnom nizu',4,'zadnjePrimljeno_ms',id==='Z6.3'?5000:1000]];
  return {...scenarios.Z6,source:soilSource,controls:[...scenarios.Z6.controls,{key:'prag',label:'Prag alarma · %',initial:25,step:1}],
    samples:adc.map((value,i)=>({adc:value,mokro:1000,suho:3000,prag:25,mreza:id!=='Z6.4'||i===0})),probes};
}
export function replayField(id:FieldId,inputs:Inputs[],settings:Inputs){
  if(id==='Z6.2' && (typeof settings.prag!=='number'||!Number.isFinite(settings.prag)||settings.prag<0||settings.prag>100))
    throw Error('Upiši prag od 0 do 100 %.');
  return inputs.map((u,i)=>{
    if(id==='Z6.2')return {...u,prag:settings.prag};
    if(id==='Z6.3')return {...u,mreza:i===0};
    if(id==='Z6.4' && i===inputs.length-1)return {...u,mreza:true};
    return {...u};
  });
}
export const replayLabel:Partial<Record<FieldId,string>>={
  'Z1.2':'Ponovi dodire iz A','Z6.2':'Ponovi A s odabranim pragom','Z6.3':'Ponovi A s prekidom nakon prvog uzorka','Z6.4':'Ponovi A s povratkom veze na zadnjem uzorku'
};
export const touchColumns=['Vrijeme (ms)','Dodir (x, y)','U zoni','Stanje releja'];
export const soilColumns=['Vrijeme (ms)','ADC · mokro / suho','Vlaga tla','Prag / alarm','Veza','Posljednji uzorak u pregledniku'];
const on=(v:unknown)=>v===true?'uključen':v===false?'isključen':'—';
export function touchRow({input:u,output:o}:Frame){
  return [String(u.vrijeme),u.x+', '+u.y,o.zona===true?'da':o.zona===false?'ne':'—',on(o.relej)];
}
export function soilRow({input:u,output:o}:Frame){
  const remote=o.preglednik;
  const last=remote && typeof remote==='object'?remote.id+' · '+remote.vrijeme+' ms · '+remote.vlaga+' %':
    o.zadnjePrimljeno_ms==null?'Nema primljenog uzorka':o.zadnjePrimljeno_ms+' ms';
  const age = sampleAge(u.vrijeme, remote?.vrijeme ?? o.zadnjePrimljeno_ms);
  const ageLabel = age === null ? '' : ' · ' + age.toString().replace('.', ',') + ' s · ' + freshness(age);
  return [String(u.vrijeme),u.adc+' · '+u.mokro+' / '+u.suho,(o.vlagaTla_posto??'—')+' %',
    (u.prag??25)+' % / '+on(o.lokalniAlarm),u.mreza?'dostupna':'prekinuta',last+ageLabel];
}
export function recordedField(d:Draft,slot:'A'|'B'){
  const trial=d.experiments?.[slot],frames=(slot==='A'?d.fieldA:d.fieldB)??[];
  return trial?.kind==='koraci' && matchesStepInputs(frames,trial.inputs)?frames:[];
}
