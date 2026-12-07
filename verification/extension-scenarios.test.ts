import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {extensionConfig, gradeExtension, runExtension, type ExtensionId} from '../src/grade4/extensionScenarios';
import type {PathId} from '../src/grade4/catalog';

function defaults(id: ExtensionId, path: PathId = 'us2') {
  return Object.fromEntries(extensionConfig(id, path).settings.map(field => [field.key, field.initial]));
}
const fullScore = [true, true, true, true, true];

for (const path of ['iot2', 'us2'] as const) {
  test(path + ' Z3.5 preserves the other zone, handles ambiguity, then cancels without changing the last state', () => {
    const id = 'Z3.5', cfg = extensionConfig(id,path);
    const zone = path === 'us2' ? 'kod klupa' : 'na južnoj gredici';
    const newZone = path === 'us2' ? 'kod ploče' : 'na sjevernoj gredici';
    const initial = defaults(id,path);
    assert.throws(() => runExtension(id,'A',initial,path), /Dopuni oba/);
    const A = {...initial, benchOn:'uključi svjetlo ' + zone + '|upali svjetlo ' + zone, benchOff:'isključi svjetlo ' + zone};
    const B = {...A, first:'Uključi svjetlo.'};
    const N = {...B, independent: 'Uključi svjetlo ' + newZone + '.'};
    const aRows = runExtension(id,'A',A,path).rows;
    const bRows = runExtension(id,'B',B,path).rows;
    const nRows = runExtension(id,'N',N,path).rows;
    assert.deepEqual(aRows[1].slice(-2), ['0','1']);
    assert.deepEqual(bRows.map(row=>row.slice(-2)), [['0','0'],['0','0'],['0','1'],['0','1'],['0','1']]);
    assert.deepEqual(nRows.map(row=>row.slice(-2)), [['0','1'],['1','1'],['1','1'],['1','1']]);
    assert.match(bRows[1][2], /koja zona/);
    assert.match(bRows[2][2], /Pojašnjenje prihvaćeno/);
    assert.match(nRows[3][2], /Odustajanje/);
    assert.deepEqual(runExtension(id,'B',B,path),runExtension(id,'B',JSON.parse(JSON.stringify(B)),path));
    const answers={one:'0,1',two:'1,1',comparison:'2, zona'};
    assert.deepEqual(gradeExtension(id,A,B,N,answers,path), fullScore);
    assert.deepEqual(gradeExtension(id,A,B,undefined,answers,path), [true,true,false,true,true]);
    assert.equal(gradeExtension(id,A,{...B,benchOn:'uključi svjetlo ' + zone},N,answers,path)[4], false);
    assert.deepEqual(gradeExtension(id,A,B,N,{one:'1,0',two:'0,0',comparison:'3, zona'},path), [true,false,false,true,false]);
    assert.throws(() => runExtension(id,'A',{...A,benchOn:A.benchOff},path), /Provjeri zonu i radnju/);
    assert.throws(() => runExtension(id,'A',{...A,benchOn:A.benchOn+'|uključi svjetlo ' + zone},path), /samo jednom/);
    assert.ok(cfg.audio?.every(clip => existsSync('public/' + clip.src)));
  });

  test(path + ' Z6.6 stores every delivery and only changes the remote pointer across policies', () => {
    const id = 'Z6.6';
    const A = defaults(id,path), B = {...A,policy:'Najnovije vrijeme mjerenja'};
    const a = runExtension(id,'A',A,path).rows, b = runExtension(id,'B',B,path).rows;
    const n = runExtension(id,'N',B,path).rows;
    const expected = path === 'iot2' ? ['G2-121','G2-122','G2-123'] : ['P1-02','P1-03','P1-04'];
    const [early,recent,next] = expected;
    assert.deepEqual(a.map(r=>r.slice(0,7)),b.map(r=>r.slice(0,7)));
    const aLate=a.filter(row=>row[1]==='Dostava')[1], bLate=b.filter(row=>row[1]==='Dostava')[1];
    assert.deepEqual(aLate.slice(2,4),[early,'08:02:00']);
    assert.equal(aLate[0],'08:03:12');
    assert.equal(aLate[5],'1');
    assert.equal(aLate[6], recent + ', ' + early);
    assert.equal(aLate[7],early);
    assert.equal(bLate[7],recent);
    assert.equal(n.filter(r=>r[1]==='Dostava')[2][7],next);
    assert.deepEqual(n.slice(-2).map(r=>r.slice(-2)),[['60','svježe'],['61','zastarjelo']]);
    assert.equal(runExtension(id,'B',{...B,order:'Preskočena'},path).rows.filter(r=>r[1]==='Dostava').length,1);
    const noNew=runExtension(id,'N',{...B,newDelivery:'Bez novog mjerenja'},path).rows;
    assert.equal(noNew.at(-1)?.[7], recent);
    assert.equal(noNew.at(-1)?.[9],'61');
    const answers={one:'08:02',two:'2, 08:04',comparison:early + ', 08:03'};
    assert.deepEqual(gradeExtension(id,A,B,B,answers,path),fullScore);
    assert.deepEqual(gradeExtension(id,A,A,A,answers,path),[true,true,false,false,false]);
    assert.equal(gradeExtension(id,A,B,{...B,newDelivery:'Bez novog mjerenja'},answers,path)[2],false);
    assert.equal(gradeExtension(id,A,B,B,{...answers,comparison:recent + ', 08:03'},path)[4],false);
  });
}

test('U5.4 rejects each identity failure before checking roles and preserves authorized reading', () => {
  const id='U5.4', A=defaults(id), B={...A,name:'rasvjeta.skola.test'};
  const N={...A,newDate:'2026-11-01'};
  const output = (settings:Record<string,string>) => runExtension(id,'A',settings).rows.at(-1)?.slice(-2);
  assert.deepEqual(output(A),['naredba za otključavanje','otključano']);
  for (const date of ['2026-10-01', '2026-10-31']) assert.deepEqual(output({...A,date}),output(A));
  for (const [settings,stage] of [[B,'Ime'],[{...A,root:'Drugi korijen'},'Korijen'],[{...A,date:'2026-11-01'},'Rok']] as const) {
    const rows=runExtension(id,'A',settings).rows;
    assert.equal(rows.find(r=>r[5]==='odbijeno')?.[3],stage);
    assert.equal(rows.find(r=>r[3]==='Ovlast')?.[5],'nije provjerena');
    assert.deepEqual(rows.at(-1)?.slice(-2),['bez naredbe i podatka o stanju','zaključano']);
  }
  assert.deepEqual(output({...A,role:'Čitatelj',action:'Očitaj'}), ['odgovor: zaključano','zaključano']);
  const n=runExtension(id,'N',N).rows;
  assert.equal(n.length,21);
  assert.deepEqual(n.filter(r=>r[3]==='Izlaz').map(r=>r[6]),['zaključano','zaključano','zaključano']);
  const answers={one:'ime',two:'ovlast, da',comparison:'2, ne'};
  assert.deepEqual(gradeExtension(id,A,B,N,answers),fullScore);
  assert.deepEqual(gradeExtension(id,A,B,A,answers),[true,true,false,true,true]);
  assert.deepEqual(gradeExtension(id,A,{...B,root:'Drugi korijen'},N,answers),[true,false,true,false,false]);
  assert.deepEqual(gradeExtension(id,undefined,undefined,undefined,answers),[false,false,false,false,false]);
});

import {strFromU8,unzipSync} from 'fflate';
import {initialPrecheck,latestT1Observations,precheckRows,readVoicePrecheck} from '../src/grade4/voicePrecheck';
import {fresh,importDraft,jsonDraft} from '../src/grade4/drafts';
import {report} from '../src/grade4/report';
import {pathUnit} from '../src/grade4/catalog';

test('US 2 Z3.5 preserves exact touch coordinates, virtual wiring and both T1 observations in the same Word export', () => {
  const links={display:'Ulaz prikaza',touch:'Ulaz upravljača'} as const;
  const T1='T1 · 08:04 · 0 °C · moja oznaka: izmjerena nula\nT1 · 08:06 · prazno polje · moja oznaka: izostalo očitanje';
  const pre={...links,touches:[links,links],t1Notes:T1};
  assert.deepEqual(precheckRows(pre),[
    ['(160, 90)','prisutna','(160, 90)','Klupe · uključi','0, 1'],
    ['(120, 150)','prisutna','(120, 150)','Razmak između tipki','0, 1'],
  ]);
  assert.deepEqual(precheckRows({...pre,touches:[initialPrecheck(),links]}).map(r=>r.at(-1)), ['0, 0','0, 0']);
  assert.equal(latestT1Observations(T1+'\n'+T1),T1);
  assert.throws(()=>readVoicePrecheck({...pre,touches:[links,links,links]}));
  const d=fresh('us2','Z3.5');
  d.traceWorksheet!.precheck=pre;
  const restored=importDraft(jsonDraft(d),'us2','Z3.5');
  assert.deepEqual(restored.traceWorksheet!.precheck,pre);
  const xml=strFromU8(unzipSync(report(restored,pathUnit('us2','Z3.5')!))['word/document.xml']);
  for (const cell of ['(160, 90)','(120, 150)','0, 1','08:04','08:06','izmjerena nula','izostalo očitanje'])
    assert.ok(xml.includes(cell),cell);
  const iot=fresh('iot2','Z3.5');
  assert.equal(iot.traceWorksheet!.precheck,undefined);
  iot.traceWorksheet!.precheck=pre;
  assert.throws(()=>importDraft(jsonDraft(iot),'iot2','Z3.5'));
});
