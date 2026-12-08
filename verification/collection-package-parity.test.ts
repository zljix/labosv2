import {collectionMaterialPath} from '../src/lessons/collectionGuide';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {importProject} from '../src/project/archive';

test('Each simulation worksheet ships the same starter and Word file as its school assignment',()=>{
  const catalog=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8'));
  let variants=0;
  for(const entry of catalog.entries){
    if(!['sim30P','sim30R','sim30S','sim30T'].includes(entry.guideVersion))continue;
    for(const target of entry.targets){
      const directory='public/zbirke/'+collectionMaterialPath(entry.key,target,'',entry.guideVersion);
      const bundle=unzipSync(readFileSync(directory+'/Prilozi.zip'));
      const school=JSON.parse(readFileSync('.build/school-catalog/'+entry.templates[target],'utf8'));
      assert.deepEqual(importProject(bundle['Projekt.zip'],'Projekt.zip'),school,entry.key);
      assert(!Object.keys(school.files).some(name=>name.startsWith('postaja/')),entry.key);
      const word=readFileSync(directory+'/List.docx');
      assert.deepEqual(Buffer.from(bundle['List.docx']),word);
      assert.equal(createHash('sha256').update(word).digest('hex'),entry.wordHashes[target]);
      variants++;
    }
  }
  assert(variants>=98);
});
