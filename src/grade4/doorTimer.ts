export type Wire = '' | 'Ulaz za oznaku' | 'SIG serva' | 'GND upravljača';
export interface DoorWork {
  revision:'US2-U3.2.1';
  reader:Wire;servo:Wire;ground:Wire;
  prediction:string;guided:string;expiryA:string;expiryB:string;
  a:boolean;b:boolean;first:string;
  edgePrediction:string;checkedEdge:boolean;
  contact:string;explanation:string;
}
export const emptyDoor:DoorWork = {
  revision:'US2-U3.2.1',reader:'',servo:'',ground:'',prediction:'',guided:'',expiryA:'',expiryB:'',
  a:false,b:false,first:'',edgePrediction:'',checkedEdge:false,contact:'',explanation:'',
};
export const doorWires = ['Ulaz za oznaku','SIG serva','GND upravljača'] as const;
export function connected(w:DoorWork) {
  return w.reader===doorWires[0] && w.servo===doorWires[1] && w.ground===doorWires[2];
}
export function readDoor(data:unknown):DoorWork {
  if(!data || typeof data!=='object')throw Error('Neispravan zapis modela brave.');
  const d=data as Record<string,unknown>,result={...emptyDoor};
  if(d.revision!==result.revision)throw Error('Nepoznata revizija modela brave.');
  for(const key of ['reader','servo','ground'] as const) {
    const value=d[key];
    if(value!=='' && !doorWires.some(w=>w===value))throw Error('Neispravno odredište voda.');
    result[key]=value as Wire;
  }
  for(const key of ['prediction','guided','expiryA','expiryB','first','edgePrediction','contact','explanation'] as const) {
    const value=d[key];
    if(typeof value!=='string' || value.length>2000)throw Error('Neispravan odgovor u modelu brave.');
    result[key]=value;
  }
  for(const key of ['a','b','checkedEdge'] as const) {
    const value=d[key];
    if(typeof value!=='boolean')throw Error('Neispravan pokus u modelu brave.');
    result[key]=value;
  }
  if((result.b && !result.a) || (result.checkedEdge && !result.b) || (result.a && !connected(result)))throw Error('Pokus brave sadrži proturječne korake.');
  return result;
}
type Card='—'|'A17'|'B04';
type Scan=readonly [number,Card];
export const doorSequence:Scan[]=[[30,'B04'],[60,'—'],[120,'A17'],[400,'—'],[450,'A17']];
const boundarySequence = (arrival:number):Scan[]=>[[120,'A17'],[330,'—'],[arrival,'A17']];

// The virtual timer ticks once per millisecond. A new accepted card resets its counter.
export function doorTrace(n:number,inputs:Scan[],observe:number[]) {
  const events=new Map(inputs);
  const possibleExpiries=inputs.filter(([,card])=>card==='A17').map(([ms])=>ms+n);
  const times=[...new Set([0,...inputs.map(([ms])=>ms),...possibleExpiries,...observe])].sort((a,b)=>a-b);
  let reader:Card='—',since:number|null=null,end:number|null=null;
  return times.map(ms=>{
    const decisions:string[]=[];
    if(end!==null && ms>=end){decisions.push('Istek dozvole');end=null;}
    const card=events.get(ms);
    if(card!==undefined) {
      if(card==='—')decisions.push('Kartica uklonjena');
      else if(reader!=='—')decisions.push('Očitanje bez novog dolaska');
      else if(card==='B04')decisions.push('Oznaka odbijena');
      else if(end!==null)decisions.push('Aktivna dozvola zadržava rok');
      else {since=ms;end=ms+n;decisions.push('Nova dozvola');}
      reader=card;
    }
    const counter=since===null?0:Math.min(n,ms-since);
    return {ms,reader,counter,end,angle:end!==null?90:0,decision:decisions.join(' · ') || 'Očitanje'};
  });
}
const timesAB=[119,120,269,270,300,369,370,449,450,599,600,699,700];
export function doorTables(w:DoorWork) {
  if(!w.a || !connected(w))return [];
  const first=doorTrace(250,doorSequence,timesAB),second=doorTrace(150,doorSequence,timesAB);
  const headers=['t (ms)','Čitač','Odluka A','c A','Servo A (°)'];
  if(w.b)headers.push('Odluka B','c B','Servo B (°)');
  const rows=first.map((r,i)=>[String(r.ms),r.reader,r.decision,String(r.counter),String(r.angle),
    ...(w.b?[second[i].decision,String(second[i].counter),String(second[i].angle)]:[])]);
  const result=[{caption:'Isti niz kartica · A s N = 250'+(w.b?' i B s N = 150':''),headers,rows}];
  if(w.checkedEdge) {
    for(const arrival of [369,370]){
      const boundary=doorTrace(250,boundarySequence(arrival),[369,370,371,619,620]);
      result.push({caption:'Uklanjanje u 330. ms · novi dolazak u '+arrival+'. ms',headers:['t (ms)','Čitač','Odluka','c','Servo (°)','Rok (ms)'],
        rows:boundary.map(r=>[String(r.ms),r.reader,r.decision,String(r.counter),String(r.angle),r.end===null?'—':String(r.end)])});
    }
  }
  return result;
}
export function doorNotes(w:DoorWork) {
  return ['U3.2 · Vrijeme dozvole za ulaz · '+w.revision,'Takt 1 MHz · predjelitelj 1000 · korak 1 ms',
    'Virtualni spoj','OUT čitača → '+(w.reader||'—'),'PWM upravljača → '+(w.servo||'—'),'GND čitača i serva → '+(w.ground||'—'),
    'Vođeni primjer · očekivani c i izlaz u 59. i 60. ms · '+(w.guided||'—'),'Predviđanje za B04 i A17 · '+(w.prediction||'—'),'Predviđeni istek A (ms) · '+(w.expiryA||'—'),'Predviđeni istek B (ms) · '+(w.expiryB||'—'),
    'Prvi različiti izlaz (ms) · '+(w.first||'—'),'Predviđanje za 369 i 370 ms · '+(w.edgePrediction||'—'),
    'Signal za potvrdu položaja vrata · '+(w.contact||'—'),'Obrazloženje prema dvama retcima · '+(w.explanation||'—')];
}
