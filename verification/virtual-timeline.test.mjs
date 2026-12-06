import test from 'node:test';
import assert from 'node:assert/strict';
import { timelineInputs, sampleEvents, compareTimeline, eventsFromInputs } from '../src/grade4/virtualTimeline.ts';

const initial = {veza:true, temperatura:20, prag:24};
const events = sampleEvents(0,1000,5,i=>({temperatura:20+i*2}));
const fault = {startMs:1000,endMs:3000,changes:{veza:false}};
test('virtual clock and persistent inputs are deterministic, with an exclusive fault end',()=>{
  const a=timelineInputs(initial,events), b=timelineInputs(initial,events,[fault]);
  assert.deepEqual(a.map(x=>x.vrijeme),[0,1000,2000,3000,4000]);
  assert.deepEqual(b.map(x=>x.veza),[true,false,false,true,true]);
  assert.deepEqual(b.map(x=>x.temperatura),a.map(x=>x.temperatura));
  assert.deepEqual(timelineInputs(initial,events,[fault]),b);
  assert.equal(initial.veza,true);
  b[0].temperatura=999; assert.equal(a[0].temperatura,20);
});
test('a persistent event during a fault returns at recovery instead of the original baseline',()=>{
  const e=[{atMs:0,changes:{}},{atMs:100,changes:{prag:30}},{atMs:200,changes:{}}];
  assert.deepEqual(timelineInputs({prag:24},e,[{startMs:0,endMs:200,changes:{prag:10}}]).map(x=>x.prag),[10,10,30]);
});
test('overlapping independent fields are supported; ambiguous overlapping overrides are rejected',()=>{
  assert.equal(timelineInputs(initial,events,[fault,{startMs:0,endMs:2000,changes:{prag:30}}])[1].prag,30);
  assert.throws(()=>timelineInputs(initial,events,[fault,{startMs:0,endMs:2000,changes:{veza:true}}]),/Preklopljeni/);
});
test('bad clock, hidden time override, unknown fault input and ineffective faults are rejected',()=>{
  assert.throws(()=>sampleEvents(0,0,5,()=>({})),/period/);
  assert.throws(()=>sampleEvents(0,1,201,()=>({})),/broj/);
  assert.throws(()=>sampleEvents(Number.MAX_SAFE_INTEGER,1,2,()=>({})),/Virtualno/);
  assert.throws(()=>timelineInputs(initial,[{atMs:0,changes:{}},{atMs:0,changes:{}}]),/strogo/);
  assert.throws(()=>timelineInputs(initial,[{atMs:-1,changes:{}}]),/Virtualno/);
  assert.throws(()=>timelineInputs(initial,[{atMs:0,changes:{vrijeme:10}}]),/ulaz/);
  assert.throws(()=>timelineInputs(initial,events,[{startMs:0,endMs:1,changes:{nepoznat:true}}]),/nepoznatog/);
  assert.throws(()=>timelineInputs(initial,events,[{startMs:1,endMs:2,changes:{veza:false}}]),/nijedan/);
  assert.throws(()=>timelineInputs(initial,[{atMs:0,changes:{temperatura:Infinity}}]),/ulaz/);
});
test('saved-input constraints: values, field count and no reserved keys',()=>{
  assert.throws(()=>timelineInputs(initial,[{atMs:0,changes:{x:'a'.repeat(257)}}]),/ulaz/);
  assert.throws(()=>timelineInputs({},[{atMs:0,changes:Object.fromEntries(Array.from({length:20},(_,i)=>['k'+i,i]))}]),/Previše/);
  assert.throws(()=>timelineInputs(JSON.parse('{"__proto__":1}'),[{atMs:0,changes:{}}]),/ulaz/);
  assert.throws(()=>timelineInputs(initial,[]),/200/);
});
// Simple independent reference replay demonstrating the established Inputs/Frame shape.
// This is a unit-test model, not the existing Labos network engine or an official grader.
function referenceReplay(inputs){
  let remote=null;
  return inputs.map(input=>{
    if(input.veza) remote=input.temperatura;
    return {input:{...input},output:{alarm:input.temperatura>=input.prag,udaljeno:remote}};
  });
}
test('A/B comparison: a local alarm still operates while the remote value is stale',()=>{
  const a=referenceReplay(timelineInputs(initial,events)),b=referenceReplay(timelineInputs(initial,events,[fault]));
  const rows=compareTimeline(a,b,['alarm','udaljeno']);
  assert.deepEqual(rows.filter(r=>r.field==='alarm'&&r.changed),[]);
  assert.deepEqual(rows.filter(r=>r.field==='udaljeno'&&r.changed).map(r=>r.atMs),[1000,2000]);
  assert.equal(b[2].output.alarm,true); assert.equal(b[2].output.udaljeno,20);
  assert.equal(b[3].output.udaljeno,26);
});
test('comparison distinguishes null from missing and rejects mismatched clocks and non-scalar values',()=>{
  const f=(vrijeme,output)=>({input:{vrijeme},output});
  assert.deepEqual(compareTimeline([f(0,{x:null})],[f(0,{})],['x']),[{atMs:0,field:'x',a:null,b:undefined,changed:true}]);
  assert.throws(()=>compareTimeline([f(0,{x:1})],[f(1,{x:1})],['x']),/vremensku/);
  assert.throws(()=>compareTimeline([f(0,{x:[]})],[f(0,{x:1})],['x']),/skalarni/);
  assert.throws(()=>compareTimeline([f(0,{x:1})],[],['x']),/Neusporedivi/);
  assert.throws(()=>compareTimeline([f(0,{x:1})],[f(0,{x:1})],['x','x']),/Neusporedivi/);
});

test('invalid callback results cannot be silently spread into an empty or indexed record',()=>{
  for(const bad of [null,undefined,3,true,'x',[],new Date(),new Map(),{[Symbol('x')]:1}])
    assert.throws(()=>sampleEvents(0,1,1,()=>bad),/Neispravan zapis/);
  assert.throws(()=>sampleEvents(0,1,1,()=>({x:undefined})),/Neispravan ulaz/);
  let evaluated=false;
  const getter={get x(){evaluated=true;return 1;}};
  assert.throws(()=>sampleEvents(0,1,1,()=>getter),/Neispravan zapis/);
  assert.equal(evaluated,false);
});
test('malformed records, hidden values and sparse arrays fail explicitly',()=>{
  assert.throws(()=>timelineInputs({},new Array(1)),/200 koraka/);
  assert.throws(()=>timelineInputs({},events,new Array(1)),/200 kvarova/);
  assert.throws(()=>timelineInputs({},[null]),/Neispravan zapis/);
  assert.throws(()=>timelineInputs({},[{atMs:0,changes:{},typo:true}]),/Neispravan događaj/);
  assert.throws(()=>timelineInputs({},events,[{startMs:0,endMs:1,changes:{},other:true}]),/Neispravan kvar/);
  const hidden=Object.defineProperty({},'x',{value:1});
  assert.throws(()=>timelineInputs(hidden,events),/Neispravan zapis/);
  assert.throws(()=>timelineInputs(Object.create({x:1}),events),/Neispravan zapis/);
});
test('adjoining faults on one field and shuffled independent faults are deterministic',()=>{
  const f1={startMs:0,endMs:1000,changes:{veza:false}};
  const f2={startMs:1000,endMs:2000,changes:{veza:false}};
  const f3={startMs:1000,endMs:4000,changes:{prag:21}};
  const a=timelineInputs(initial,events,[f1,f2,f3]);
  assert.deepEqual(a,timelineInputs(initial,events,[f3,f2,f1]));
  assert.deepEqual(a.map(x=>x.veza),[false,false,true,true,true]);
  assert.deepEqual(a.map(x=>x.prag),[24,21,21,21,24]);
});
test('maximum 200 samples and 19 non-time fields round-trip without losing data',()=>{
  const e=sampleEvents(0,2,200,i=>({x:i}));
  const base=Object.fromEntries(Array.from({length:18},(_,i)=>['k'+i,i]));
  const rows=timelineInputs(base,e);
  assert.equal(rows.length,200);assert.equal(Object.keys(rows[0]).length,20);
  assert.deepEqual(JSON.parse(JSON.stringify(rows)),rows);
  assert.equal(rows.at(-1).vrijeme,398);
  assert.throws(()=>timelineInputs({...base,other:1},e),/Previše/);
  assert.throws(()=>timelineInputs({},Array.from({length:201},(_,i)=>({atMs:i,changes:{}}))),/200/);
  assert.throws(()=>timelineInputs({},[{atMs:0,changes:{x:1}}],Array.from({length:201},()=>({startMs:0,endMs:1,changes:{x:2}}))),/200/);
});
test('time and fault endpoints are safe integers; first or final instant may be affected',()=>{
  const e=sampleEvents(Number.MAX_SAFE_INTEGER-1,1,2,i=>({x:i}));
  assert.equal(e[1].atMs,Number.MAX_SAFE_INTEGER);
  for(const bad of [NaN,Infinity,-1,1.5,'1',Number.MAX_SAFE_INTEGER+1]){
    assert.throws(()=>sampleEvents(bad,1,1,()=>({})),/Virtualno/);
    assert.throws(()=>timelineInputs({},[{atMs:0,changes:{}}],[{startMs:bad,endMs:10,changes:{x:1}}]),/Virtualno/);
  }
  assert.deepEqual(timelineInputs(initial,events,[{startMs:4000,endMs:4001,changes:{veza:false}}]).map(x=>x.veza),[true,true,true,true,false]);
  assert.throws(()=>timelineInputs(initial,events,[{startMs:1000,endMs:1000,changes:{veza:false}}]),/Prazan/);
});
test('inputs are snapshots even with repeated callback record and immutable sources',()=>{
  const record={x:0};
  const e=sampleEvents(0,1,3,i=>{record.x=i;return record;});
  record.x=9;
  assert.deepEqual(e.map(x=>x.changes.x),[0,1,2]);
  const immutable=Object.freeze(e.map(x=>Object.freeze({...x,changes:Object.freeze(x.changes)})));
  assert.deepEqual(timelineInputs(Object.freeze({x:8}),immutable).map(x=>x.x),[0,1,2]);
});
test('adapter preserves complete snapshots, explicit resets and schema order',()=>{
  const rows=[{vrijeme:0,x:1,veza:false},{veza:true,x:2,vrijeme:10},{x:1,veza:true,vrijeme:20}];
  const converted=eventsFromInputs(rows);
  assert.deepEqual(timelineInputs({},converted),rows);
  assert.throws(()=>eventsFromInputs([{vrijeme:0,x:1},{vrijeme:1}]),/strukturu/);
  assert.throws(()=>eventsFromInputs([{vrijeme:0,x:1},{vrijeme:0,x:1}]),/strogo/);
  assert.throws(()=>eventsFromInputs([{x:1}]),/Nedostaje/);
  assert.throws(()=>eventsFromInputs(new Array(2)),/200/);
});
test('nested scalar comparison reads actual selected leaves; missing path and null differ',()=>{
  const a=[{input:{vrijeme:0},output:{preglednik:null}},{input:{vrijeme:1},output:{preglednik:{vlaga:20,vrijeme:1}}}];
  const b=[{input:{vrijeme:0},output:{preglednik:{vlaga:null,vrijeme:0}}},{input:{vrijeme:1},output:{preglednik:{vlaga:20,vrijeme:0}}}];
  assert.deepEqual(compareTimeline(a,b,['preglednik.vlaga','preglednik.vrijeme']).map(x=>[x.a,x.b,x.changed]),[[undefined,null,true],[undefined,0,true],[20,20,false],[1,0,true]]);
  for(const field of ['a..b','.x','x.','__proto__.x','x.constructor','x.prototype',null,7])
    assert.throws(()=>compareTimeline(a,b,[field]),/Neusporedivi/);
});
test('comparison rejects malformed or sparse frames and selected invalid scalars',()=>{
  const good=[{input:{vrijeme:0},output:{x:1}}];
  for(const bad of [new Array(1),[null],[{input:null,output:{x:1}}],[{input:{vrijeme:0},output:null}],[{input:{vrijeme:0},output:[]} ]])
    assert.throws(()=>compareTimeline(good,bad,['x']));
  for(const x of [undefined,Infinity,NaN,{},[], 'x'.repeat(257)])
    assert.throws(()=>compareTimeline(good,[{input:{vrijeme:0},output:{x}}],['x']),/skalarni/);
  assert.throws(()=>compareTimeline(good,good,new Array(1)),/Neusporedivi/);
  assert.throws(()=>compareTimeline([...good,...good],[...good,...good],['x']),/vremensku/);
});
test('null-prototype dictionaries are accepted, but unsafe field names and accessors are not',()=>{
  const clean=Object.assign(Object.create(null),{x:1});
  assert.equal(timelineInputs(clean,[{atMs:0,changes:{}}])[0].x,1);
  for(const k of ['constructor','prototype','__proto__','vrijeme','']){
    assert.throws(()=>timelineInputs({},[{atMs:0,changes:Object.fromEntries([[k,1]])}]),/Neispravan ulaz/);
  }
  let invoked=false;
  const output={get x(){invoked=true;return 2;}};
  assert.throws(()=>compareTimeline([{input:{vrijeme:0},output}],[{input:{vrijeme:0},output:{x:1}}],['x']),/Neispravan zapis/);
  assert.equal(invoked,false);
});
test('500 deterministic generated fault cases match the independent interval oracle',()=>{
  let seed=0x6a09e667;
  const rand=limit=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%limit;};
  for(let trial=0;trial<500;trial++){
    const n=2+rand(25),period=1+rand(50),first=rand(n),last=first+1+rand(n-first);
    const values=Array.from({length:n},()=>rand(4096));
    const e=sampleEvents(0,period,n,i=>({adc:values[i]}));
    const f={startMs:first*period,endMs:last*period,changes:{mreza:false}};
    const a=timelineInputs({adc:0,mreza:true},e),b=timelineInputs({adc:0,mreza:true},e,[f]);
    for(let i=0;i<n;i++){
      assert.deepEqual(a[i],{adc:values[i],mreza:true,vrijeme:i*period});
      assert.deepEqual(b[i],{adc:values[i],mreza:!(i>=first&&i<last),vrijeme:i*period});
    }
  }
});
test('non-JSON array properties and accessor indices cannot override list operations',()=>{
  let invoked=false;
  const a=[{atMs:0,changes:{}}];
  Object.defineProperty(a,'map',{get(){invoked=true;return Array.prototype.map;}});
  assert.throws(()=>timelineInputs({},a),/200/);assert.equal(invoked,false);
  const b=[];Object.defineProperty(b,'0',{get(){invoked=true;return {atMs:0,changes:{}};},enumerable:true});
  assert.throws(()=>timelineInputs({},b),/200/);assert.equal(invoked,false);
  const fields=['x'];fields.extra=1;
  const frame={input:{vrijeme:0},output:{x:1}};
  assert.throws(()=>compareTimeline([frame],[frame],fields),/Neusporedivi/);
});
test('negative zero uses JSON canonical zero from the first execution, not only after saving',()=>{
  const rows=timelineInputs({adc:-0},[{atMs:-0,changes:{}}]);
  assert.equal(Object.is(rows[0].vrijeme,-0),false);
  assert.equal(Object.is(rows[0].adc,-0),false);
  assert.deepEqual(rows,JSON.parse(JSON.stringify(rows)));
  const e=eventsFromInputs([{vrijeme:-0,adc:-0}]);
  assert.equal(Object.is(e[0].atMs,-0),false);assert.equal(Object.is(e[0].changes.adc,-0),false);
});
