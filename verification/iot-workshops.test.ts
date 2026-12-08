import {answers,replay,worker} from './iot-workshop-fixtures';
import test from 'node:test';
import assert from 'node:assert/strict';
import {strFromU8,unzipSync} from 'fflate';
import {definitions,type WorkshopId} from '../src/grade4/iot/definitions';
import {assessWork,emptyWork,firstEvidenceRow,seedFor} from '../src/grade4/iot/work';
import {verifyBook} from '../src/grade4/iot/bookProof';
import {createHandover,openHandover} from '../src/grade4/iot/dataTrials';
import {runBook} from '../src/grade4/iot/bookTrials';
import {defaultBook,initialParams} from '../src/grade4/iot/book';
import matrix from '../src/grade4/iot/sources.json';
import {fresh,importDraft,jsonDraft} from '../src/grade4/drafts';
import {pathUnit} from '../src/grade4/catalog';
import {report} from '../src/grade4/report';
import {simulatorYear} from '../src/putanje/plan';

for(const id of Object.keys(answers) as WorkshopId[]){
  test(id+' · pokusi A/B, neovisan ulaz, rubrika i obnova rada',async()=>{
    const path=/^(U|PLC)/.test(id)?'us2':'iot2';
    const initial=definitions[id].initial, solution=answers[id],a=await replay(id,initial,0),b=await replay(id,solution,0),n=await replay(id,solution,1);
    const first=firstEvidenceRow(a,b);
    assert.ok(first>=0,'A i B trebaju dati različit trag');
    for(const rows of [b,n])for(const g of [1,2])assert.ok(rows.some(r=>r.group===g)&&rows.filter(r=>r.group===g).every(r=>r.pass),JSON.stringify(rows.filter(r=>r.group===g&&!r.pass)));
    const work=emptyWork(id);Object.assign(work,{source:solution,prediction:a[0].value,pairA:a[0].value,pairB:b[0].value,selected:first});
    work.captures={A:{source:initial,rows:a},B:{source:solution,rows:b},N:{source:solution,rows:n}};
    const draft=fresh(path,id);draft.iotWork=work;
    const restored=importDraft(jsonDraft(draft),path,id);
    assert.deepEqual(await assessWork(id,path,restored.iotWork!,replay),Array(path==='us2'?5:8).fill(true));
    assert.deepEqual(await assessWork(id,path,emptyWork(id),replay),Array(path==='us2'?5:8).fill(false));
    const xml=strFromU8(unzipSync(report(restored,pathUnit(path,id)!))['word/document.xml']);
    for(const s of ['Pokus A','Pokus B','Neovisna provjera',a[0].label])assert.ok(xml.includes(s));
    if(id.startsWith('Z'))assert.throws(()=>importDraft(jsonDraft(draft),'us2',id));
  });
}
test('Cijela putanja sadrži 84 jedinstvena termina, izvori pokrivaju svih 20 poglavlja',()=>{
  const plan=simulatorYear('iot2'),rows=Object.values(matrix).flat();assert.equal(plan.length,84);assert.equal(new Set(plan.map(r=>r.id)).size,84);
  assert.equal(rows.length,161);assert.equal(new Set(rows.map(r=>r.chapter)).size,20);assert.equal(rows.filter(r=>r.source==='Pokus A/B').length,20);assert.equal(rows.filter(r=>r.source==='Završni projekt').length,5);
  assert.ok(Object.keys(matrix).every(id=>plan.some(r=>r.id===id)));
  assert.equal(seedFor('iot2','N')===seedFor('us2','N'),false);
});
for(const [mode,count] of [['T',9],['P',7],['V',11],['K',18]] as const){
  test(mode+' · stvarni zahtjevi, tijela, broj redaka i identiteti iz odgovora',async()=>{
    const rows=await runBook({id:mode==='K'?'I13.1':'I8.4',mode,params:{doSlucaja:mode+String(count).padStart(2,'0')}},await worker);
    const tests=rows.filter(r=>r.label.includes(' · '));assert.equal(tests.length,count);
    assert.deepEqual(tests.filter(r=>r.label.endsWith('odstupanje')),[]);
  });
}
for(const [id,items] of Object.entries(matrix)){
  for(const item of items.filter(r=>'a' in r)){
    const mode=item.source==='Završni projekt'?'Projekt':'Radni prilog';
    test(id+' · '+item.title,async()=>{
      const output=await Promise.all([false,true].map(b=>runBook({id,mode,params:initialParams(id,mode,b)},workerExecute)));
      assert.notDeepEqual(output[0],output[1]);
      const draft=fresh('iot2',id),w=defaultBook(id);w.selected=items.indexOf(item);w.mode=mode;
      w.B={job:{id,mode,params:initialParams(id,mode,true)},rows:output[1]};draft.bookWork=w;
      const restored=importDraft(jsonDraft(draft),'iot2',id);
      assert.ok(strFromU8(unzipSync(report(restored,pathUnit('iot2',id)!))['word/document.xml']).includes(item.title));
    });
  }
}
async function workerExecute(job:Record<string,unknown>){return (await worker)(job);}
test('Atomska serija odbija cijelu pošiljku nakon loše stavke ili duplikata',async()=>{
  for(const [serija,duplikat,count] of [[[31,32,33],false,3],[[31,110,33],false,0],[[31,32,33],true,0]] as const){
    const rows=await runBook({id:'I5.4',mode:'Atomska serija',params:{serija,duplikat}},workerExecute);assert.equal(rows.at(-1)?.value,String(count));
  }
});

test('Pet završnih projekata · izvorni kriteriji i zaključci iz ponovljenog izvođenja',async()=>{
  for(const id of ['Z3.5','Z6.4','I5.3','I9.3','I14.3']){
    const b=defaultBook(id);
    for(const slot of ['A','B'] as const){
      const job={id,mode:'Projekt',params:initialParams(id,'Projekt',slot==='B')};
      b[slot]={job,rows:await runBook(job,workerExecute)};
    }
    const proof=await verifyBook(id,b,workerExecute);
    assert.ok(proof.length>=4);
    assert.deepEqual(proof.filter(r=>!r.pass),[],id+': '+JSON.stringify(proof));
    b.B!.rows[0].value='Promijenjen izvezeni rezultat.';
    assert.equal((await verifyBook(id,b,workerExecute))[1].pass,false);
  }
});
test('Nula, praznina, 55 °C i dva susjedna intervala imaju zasebne kontrole',async()=>{
  for(const id of ['Z2.2','I3.3','I12.2']){
    const b=defaultBook(id);
    for(const slot of ['A','B'] as const){
      const job={id,mode:'Radni prilog',params:initialParams(id,'Radni prilog',slot==='B')};
      b[slot]={job,rows:await runBook(job,workerExecute)};
    }
    const rows=await verifyBook(id,b,workerExecute);assert.ok(rows.length>=4);
    assert.deepEqual(rows.filter(r=>!r.pass),[],JSON.stringify(rows));
  }
});
test('I14.3 · prijenos datotekom u praznu sesiju i dodatni nepoznati uređaj',async()=>{
  for(const source of [definitions['I14.3'].initial,answers['I14.3']]){
    const packet=JSON.parse(JSON.stringify(await createHandover(source,0,workerExecute)));
    const independentlyOpened=await openHandover(packet,0,workerExecute);
    assert.equal(independentlyOpened[0].value,source===answers['I14.3']?'2':'0');
    if(source===answers['I14.3'])assert.equal(independentlyOpened.find(r=>r.label==='Novi uređaj izvan primopredaje')?.value,'[400,0]');
  }
});
