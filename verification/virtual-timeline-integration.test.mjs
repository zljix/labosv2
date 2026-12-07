import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {scenarios,temperatureLimits,voiceSynonyms,sequenceInputs,scenarioWorker} from '../src/grade4/scenarios.ts';
import {fieldScenario,replayField,recordedField} from '../src/grade4/fieldLessons.ts';
import {networkScenario,networkReplay,savedNetworkRows} from '../src/grade4/networkLesson.ts';
import {capture,readExperiments,matchesStepInputs} from '../src/grade4/experiments.ts';
import {timelineInputs,sampleEvents,eventsFromInputs,compareTimeline} from '../src/grade4/virtualTimeline.ts';

// Run the actual scenarioWorker implementation with a message bridge in Node.
// Only checked-in, trusted scenario sources are executed here. This is not a
// replacement for the application's browser sandbox or official grader.
function replay(source,inputs){
  let response;
  const self={postMessage(value){response=structuredClone(value);}};
  runInNewContext(scenarioWorker+'\nself.onmessage({data});',
    {self,data:structuredClone({source,inputs}),structuredClone},{timeout:2000});
  assert(response,'Worker did not reply');assert.equal(response.error,undefined,response.error);
  assert.equal(response.result.length,inputs.length);
  assert(matchesStepInputs(response.result,inputs));
  return response.result;
}
const adapt=rows=>timelineInputs({},eventsFromInputs(rows));
const rangeOverride=(rows,changes,first=0,last=rows.length-1)=>({startMs:rows[first].vrijeme,endMs:rows[last].vrijeme+1,changes});
const changesAt=(rows,field)=>rows.filter(r=>r.field===field&&r.changed).map(r=>r.atMs);

const allScenarios=[...Object.entries(scenarios),['Z2.3',temperatureLimits],['Z3.2',voiceSynonyms],
  ...['Z1.1','Z1.2','Z6.1','Z6.2','Z6.3','Z6.4'].map(id=>[id,fieldScenario(id)]),
  ...['Z4.1','Z4.2'].map(id=>[id,networkScenario(id)])];
for(const [id,s] of allScenarios){
  test(`${id}: complete legacy preset and actual worker output are unchanged by N1 adapter`,()=>{
    const legacy=sequenceInputs(s), adapted=adapt(legacy);
    assert.deepEqual(adapted,legacy);
    assert.deepEqual(replay(s.source,adapted),replay(s.source,legacy));
  });
}

test('Z4.1: same packet, 120 m distance; same result as legacy replay with three technologies',()=>{
  const s=networkScenario('Z4.1'), a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{metri:120})]);
  assert.deepEqual(b,networkReplay('Z4.1',a,{metri:120}));
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.deepEqual(fa.map(f=>f.output.isporuka),[true,true,true]);
  assert.deepEqual(fb.map(f=>f.output.isporuka),[false,false,true]);
  const diff=compareTimeline(fa,fb,['isporuka','energija_mJ','paket']);
  assert.deepEqual(changesAt(diff,'isporuka'),[1000,2000]);
  assert.deepEqual(changesAt(diff,'energija_mJ'),[]);
  assert.deepEqual(changesAt(diff,'paket'),[]);
});
test('Z4.2: removal of BLE gateway does not disable Wi-Fi or NB-IoT',()=>{
  const s=networkScenario('Z4.2'),a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{pristupnik:false})]);
  assert.deepEqual(b,networkReplay('Z4.2',a,{pristupnik:false}));
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.deepEqual(fb.map(f=>f.output.isporuka),[true,false,true,false,false,true]);
  assert.deepEqual(changesAt(compareTimeline(fa,fb,['isporuka']),'isporuka'),[2000]);
  assert.match(fb[1].output.razlog,/nema BLE pristupnika/);
});
test('Z6.3: dry soil alarm remains local during outage; stale browser data and legacy replay agree',()=>{
  const s=fieldScenario('Z6.3'),a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{mreza:false},1)]);
  assert.deepEqual(b,replayField('Z6.3',a,{}));
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.equal(fb[2].output.vlagaTla_posto,10);assert.equal(fb[2].output.lokalniAlarm,true);
  assert.equal(fb[2].output.preglednik.vlaga,80);assert.equal(fb[2].output.preglednik.vrijeme,1000);
  const diff=compareTimeline(fa,fb,['lokalniAlarm','vlagaTla_posto','preglednik.vrijeme','preglednik.vlaga']);
  assert.deepEqual(changesAt(diff,'lokalniAlarm'),[]);
  assert.deepEqual(changesAt(diff,'vlagaTla_posto'),[]);
  assert.deepEqual(changesAt(diff,'preglednik.vrijeme'),[2000,3000,4000,5000]);
  assert.deepEqual(changesAt(diff,'preglednik.vlaga'),[3000,4000,5000]);
});
test('Z6.4: existing recovery replay on last sample is equivalent and refreshes the browser',()=>{
  const s=fieldScenario('Z6.4'),a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{mreza:true},a.length-1)]);
  assert.deepEqual(b,replayField('Z6.4',a,{}));
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.equal(fa.at(-1).output.preglednik.vrijeme,1000);
  assert.equal(fb.at(-1).output.preglednik.vrijeme,5000);
  assert.equal(fb.at(-1).output.preglednik.vlaga,30);
  const diff=compareTimeline(fa,fb,['preglednik.vrijeme','lokalniAlarm']);
  assert.deepEqual(changesAt(diff,'preglednik.vrijeme'),[5000]);
  assert.deepEqual(changesAt(diff,'lokalniAlarm'),[]);
});
test('Z6.3: a temporary fault recovers automatically at the exclusive end; starts in independent state',()=>{
  const s=fieldScenario('Z6.3'),a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[{startMs:2000,endMs:4000,changes:{mreza:false}}]);
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.deepEqual(fb.map(f=>f.output.preglednik.vrijeme),[1000,1000,1000,4000,5000]);
  assert.deepEqual(fa.map(f=>f.output.lokalniAlarm),fb.map(f=>f.output.lokalniAlarm));
  const startOffline=timelineInputs({},eventsFromInputs(a),[{startMs:1000,endMs:2000,changes:{mreza:false}}]);
  assert.equal(replay(s.source,startOffline)[0].output.preglednik,null);
  assert.deepEqual(replay(s.source,a),fa);
});
test('Z5: invalid data and lost transport are different outcomes; browser uses only last valid sample',()=>{
  const s=scenarios.Z5, a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{mreza:false},2)]);
  const fa=replay(s.source,a),fb=replay(s.source,b);
  assert.deepEqual(fa.map(f=>f.output.HTTP),[201,400,201]);
  assert.deepEqual(fb.map(f=>f.output.HTTP),[201,400,0]);
  assert.equal(fb[2].output.preglednik.id,'P1-1000');
  assert.equal(fa[2].output.preglednik.id,'P2-3000');
  assert.deepEqual(changesAt(compareTimeline(fa,fb,['preglednik.id']),'preglednik.id'),[3000]);
});
test('U2: original millisecond timing and debouncing survive adapter; no artificial 1-second grid',()=>{
  const s=scenarios.U2,inputs=adapt(sequenceInputs(s));
  const frames=replay(s.source,inputs);
  assert.deepEqual(inputs.map(i=>i.vrijeme),[0,100,106,110,300,450]);
  assert.deepEqual(frames.map(f=>f.output.broj),[0,1,1,1,1,2]);
  assert.equal(frames.at(-1).output.razmak_ms,350);
});
test('A/B capture, JSON import, replay, and existing evidence rows retain exact inputs',()=>{
  const s=fieldScenario('Z6.3'),a=sequenceInputs(s);
  const b=timelineInputs({},eventsFromInputs(a),[rangeOverride(a,{mreza:false},1)]);
  const fa=replay(s.source,a),fb=replay(s.source,b);
  const experiments={A:capture({unit:'Z6.3',source:s.source,frames:fa}),B:capture({unit:'Z6.3',source:s.source,frames:fb})};
  const imported=readExperiments(JSON.parse(JSON.stringify(experiments)),false);
  assert.deepEqual(imported,experiments);
  assert.deepEqual(replay(imported.A.source,imported.A.inputs),fa);
  assert.deepEqual(replay(imported.B.source,imported.B.inputs),fb);
  assert.deepEqual(recordedField({experiments:imported,fieldA:fa,fieldB:fb},'B'),fb);
  const changed=structuredClone(fb);changed[0].input.adc=0;
  assert.deepEqual(recordedField({experiments:imported,fieldB:changed},'B'),[]);
  const net=networkScenario('Z4.1'),nf=replay(net.source,adapt(sequenceInputs(net)));
  const netExp=readExperiments({A:capture({unit:'Z4.1',source:net.source,frames:nf})},false);
  assert.deepEqual(savedNetworkRows({experiments:netExp,networkA:nf},'A'),nf);
});
test('existing readExperiments accepts maximum 200 samples with all scalar limits and same replay',()=>{
  const s=scenarios.U1, a=timelineInputs({adc:0},sampleEvents(0,20,200,i=>({adc:i*20})));
  const f=replay(s.source,a);
  const e=readExperiments(JSON.parse(JSON.stringify({A:capture({unit:'U1',source:s.source,frames:f})})),false);
  assert.equal(e.A.inputs.length,200);assert.deepEqual(replay(e.A.source,e.A.inputs),f);
});
