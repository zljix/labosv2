import {collectionMaterialPath} from './collectionGuide';
import {OfflineReading} from './OfflineReading';

import {createContext, useContext, useEffect, useState} from 'react';
import {appAsset} from '../platform/assets';

import {CollectionDownload} from './CollectionDownload';
import type {Edition} from './IotUsPilot';
import titles from './iotUsTitles.json';

export type ExerciseId = keyof typeof titles;
type Block = {text:string} | {img:string; alt:string} | {table:string[][]};
type Sheet = {
  hours:string; goal:string; service:string; topic:string; note:string; files:Record<string,string>;
  intro:Block[]; steps:{title:string; items:Block[]}[];
};
export const collectionAsset = (path:string) => appAsset('zbirke/'+path);

function useStationSheet(id:ExerciseId,edition:Edition): {sheet?: Sheet; failed?: boolean} {
  const path=id.replace('.','_')+'/'+edition+'.json';
  const [result,setResult]=useState<{path:string;sheet?:Sheet;failed?:boolean}>();
  useEffect(()=>{
    const controller=new AbortController();
    fetch(collectionAsset(path),{signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json() as Promise<Sheet>})
      .then(sheet=>{if(!controller.signal.aborted)setResult({path,sheet});})
      .catch(()=>{if(!controller.signal.aborted)setResult({path,failed:true});});
    return ()=>controller.abort();
  },[path]);
  return result?.path===path ? result : {};
}
export function ArchivedStationEvidence({id,edition,guide}:{id:ExerciseId;edition:Edition;guide:'v14'|'v15'|'v16'|'v17'}) {
  const {sheet,failed}=useStationSheet(id,edition);
  if (!sheet) return <p role="status">{failed?'Učenička uputa za postaju nije se učitala.':'Učitavanje ishoda i dokaza…'}</p>;
  const evidence = sheet.steps.flatMap(step=>step.items).filter((b):b is {text:string}=>'text' in b && /^DOKAZ\s/i.test(b.text));
  return <details><summary>Postaja i Word · dokazi koje pregledava nastavnik</summary><p><b>Ishod rada na postaji.</b> {sheet.goal}</p>
    <ul>{evidence.map((b,i)=><li key={i}>{b.text}</li>)}</ul>
    <CollectionDownload href={collectionAsset(Object.values(sheet.files).find(path=>path.endsWith('.docx'))!.replace(/_v[0-9]+\.docx$/,'_'+guide+'.docx'))}>Učenički Word · {edition} · {guide}</CollectionDownload>
  </details>;
}

type Track = 'iot'|'us';
export const AssignedCollectionGuide=createContext<string|undefined>(undefined);
function legacyGuide(guide?:string):guide is 'v14'|'v15'|'v16'|'v17'{
  return guide==='v14'||guide==='v15'||guide==='v16'||guide==='v17';
}
function material(id:ExerciseId,edition:Edition,track:Track,file:string,guide?:string){
  const target=edition==='Arduino'?'s3-cpp':'micropython';
  return collectionAsset(collectionMaterialPath(track+'/'+id,target,file,guide));
}
export function StationEvidence({id,edition,guide,track=id.startsWith('V3.')?'us':'iot'}:{id:ExerciseId;edition:Edition;track?:Track;guide:string}){
  const assigned=useContext(AssignedCollectionGuide);
  if(legacyGuide(assigned))return <ArchivedStationEvidence id={id} edition={edition} guide={assigned}/>;
  const version=assigned??(['sim30P','sim30R','sim30S','sim30T'].includes(guide)?guide:undefined);
  return <p><CollectionDownload filename={track+'_'+id+'_'+edition+'.docx'} href={material(id,edition,track,'List.docx',version)}>Radni list za simulaciju · {edition}</CollectionDownload></p>;
}
export function CollectionMaterials({id,edition,track}:{id:ExerciseId;edition:Edition;track:Track}){
  const assigned=useContext(AssignedCollectionGuide);
  return <section><OfflineReading id={id}/>
    <StationEvidence id={id} edition={edition} track={track} guide="simulacija"/>
    {!legacyGuide(assigned)&&<CollectionDownload filename={track+'_'+id+'_'+edition+'.zip'} href={material(id,edition,track,'Prilozi.zip',assigned)}>Preuzmi radni list i početni projekt simulatora (ZIP)</CollectionDownload>}
  </section>;
}
