import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {annualReview} from '../src/putanje/AnnualReview';
import {fresh,jsonDraft} from '../src/grade4/drafts';

test('Local annual review reads the original and the submitted work under the recorded subject',()=>{
  const start=fresh('us2','U8.5'),end=structuredClone(start);
  end.note='Impuls obnavlja rok.';
  end.iotWork!.captures.A={source:end.iotWork!.source,rows:[{label:'Relej',input:'t=999',value:'1'}]};
  const entries={'podaci.json':strToU8(JSON.stringify({scope:'osobni/us2/U8.5',at:'2026-12-08T08:00:00Z'})),
    'pocetno/U8.5.json':strToU8(jsonDraft(start)),'predaja/U8.5.json':strToU8(jsonDraft(end))};
  const item=annualReview(zipSync(entries));
  assert.equal(item.subject,'Ugradbeni sustavi 2');
  assert.deepEqual(item.parts[0].changes,['note','iotWork']);
  assert.deepEqual(item.parts[0].traces[0].rows,end.iotWork!.captures.A.rows);
  assert.throws(()=>annualReview(zipSync({...entries,'podaci.json':strToU8('{"scope":"osobni/iot2/U8.5"}')})));
});
