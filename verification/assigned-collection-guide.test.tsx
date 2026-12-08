import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AssignedCollectionGuide,CollectionMaterials} from '../src/lessons/CollectionMaterials';

test('Assigned worksheet and starter use the same published guide on reopening',()=>{
  for(const [id,current] of [['V2.1','30R'],['V1.4','30S'],['V2.5','30T']] as const){
    for(const assigned of [undefined,'sim30P','sim'+current,'v14']){
      const markup=renderToStaticMarkup(<AssignedCollectionGuide.Provider value={assigned}>
        <CollectionMaterials id={id} edition="MicroPython" track="iot"/>
      </AssignedCollectionGuide.Provider>);
      if(assigned==='v14'){
        assert(!markup.includes('Prilozi.zip'));
        assert(markup.includes('Učitavanje ishoda'));
        continue;
      }
      const path='/iot/'+id+'/micropython/'+(assigned==='sim30P'?'':current+'/');
      for(const file of ['List.docx','Prilozi.zip'])assert(markup.includes(path+file));
    }
  }
});

test('All current and earlier simulation packages linked in a school lesson exist for its language and subject',async()=>{
  const {readFileSync,existsSync}=await import('node:fs');
  const catalog=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8'));
  let variants=0;
  for(const entry of catalog.entries){
    if(!['sim30R','sim30S','sim30T'].includes(entry.guideVersion))continue;
    for(const target of entry.targets){
      const edition=target==='micropython'?'MicroPython':'Arduino';
      for(const guide of ['sim30P',entry.guideVersion]){
        const markup=renderToStaticMarkup(<AssignedCollectionGuide.Provider value={guide}>
          <CollectionMaterials id={entry.lessonId} edition={edition} track={entry.set}/>
        </AssignedCollectionGuide.Provider>);
        for(const file of ['List.docx','Prilozi.zip']){
          const href='/zbirke/simulacije/'+entry.key+'/'+target+'/'+(guide==='sim30P'?'':guide.slice(3)+'/')+file;
          assert(markup.includes('href="'+href+'"'),href);
          assert(existsSync('public'+href),href);
        }
      }
      variants++;
    }
  }
  assert.equal(variants,98);
});
