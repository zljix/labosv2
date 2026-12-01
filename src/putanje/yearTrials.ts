import {assessCollection,type Trial,type CheckResult} from '../grading/collections';
import {savedTrial} from '../grading/snapshot';
import type {Project} from '../project/model';

export const yearConditions:Record<string,string[]> = {
  'C1-07':['Spremi prvi pokus. Pri zagrijavanju od 25 na 28 °C LED i servo prelaze iz zatvorenog u otvoreni položaj.',
    'Spremi drugi pokus. Pri hlađenju od 28 na 25 °C izlazi mijenjaju stanje obrnutim redoslijedom.'],
  'C4-01':['U datoteci ventil napiši funkciju korekcija(t, pomak). Spremi prvi pokus. Funkcija vraća ispravnu vrijednost za tri temperature uz pozitivan pomak.',
    'Istu funkciju spremi u drugom pokusu i provjeri tri temperature uz negativan pomak.'],
  'US1-19':['Spremi početni raspored. Na hladnom i toplom uzorku kontroliraj LED i servo.',
    'Premjesti komponentu, zadrži iste krajeve vodiča i isti program pa spremi drugi pokus. Ponovljeni ulazi daju iste izlaze.']
};
function movedOnly(a:Project,b:Project){
  if(a.circuit.kind!=='editable'||b.circuit.kind!=='editable')return false;
  const wires=(p:Project)=>p.circuit.wires.map(w=>[w.from.component+'.'+w.from.pin,w.to.component+'.'+w.to.pin].sort().join('=')).sort();
  const parts=(p:Project)=>p.circuit.components.map(c=>[c.id,c.kind,JSON.stringify(c.properties)]).sort();
  const paired=a.circuit.components.some(c=>b.circuit.components.some(d=>c.id===d.id&&(c.x!==d.x||c.y!==d.y)));
  return paired&&JSON.stringify(wires(a))===JSON.stringify(wires(b))&&JSON.stringify(parts(a))===JSON.stringify(parts(b))&&
    Object.keys({...a.files,...b.files}).every(n=>a.files[n]===b.files[n]);
}
function correctionProbe(p:Project,offset:number,seed:number){
  const values=[-5,0,18+seed%9];
  const py='from ventil import korekcija\nfrom time import sleep_ms\n'+values.map(t=>'print("KOR", korekcija('+t+', '+offset+'))').join('\n')+'\nwhile True: sleep_ms(100)\n';
  const cpp='#include "ventil.h"\nvoid setup(){ Serial.begin(115200);\n'+values.map(t=>'Serial.print("KOR "); Serial.println(korekcija('+t+', '+offset+'));').join('\n')+'\n}\nvoid loop(){delay(100);}\n';
  return {...p,files:{...p.files,[p.entryFile]:p.language==='micropython'?py:cpp}};
}
export async function assessYearTopic(id:string,key:string,p:Project,run:(t:Trial)=>Promise<CheckResult>,version:number,seed:number){
  if(!Object.hasOwn(yearConditions,id))return assessCollection(key,p,run,version,seed);
  const snapshots=[0,1].map(i=>{try{return savedTrial(p,i)?.project;}catch{return undefined;}});
  const criteria=[];
  for(const [i,description] of yearConditions[id].entries()){
    const doc=snapshots[i],correction=id==='C4-01';
    const comparable=id!=='US1-19'||i===0||!!(doc&&snapshots[0]&&movedOnly(snapshots[0],doc));
    const offset=i?-1.5:0.75;
    const project=doc&&correction?correctionProbe(doc,offset,seed):doc;
    const r=project&&comparable?await run({key,index:i,version,project,inputs:{},label:'',yearProbe:correction?'correction':id==='C1-07'&&i?'cooling':'warming'}):undefined;
    const passed=r?.passed===true;
    criteria.push({id:'godisnji'+i,passed,description,maxPoints:4,points:passed?4:0,explanation:passed?r!.explanation:description});
  }
  return {status:'evaluated',criteria,message:'Provjereni su spremljeni izvori i sklop.',points:criteria.reduce((n,c)=>n+c.points,0),maxPoints:8};
}
