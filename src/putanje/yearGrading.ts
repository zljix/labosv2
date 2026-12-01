import {yearConditions} from './yearTrials';
import {collectionProfile} from '../grading/collections';
import {parts,thirdLesson,type ThirdTrack} from './plan';
import {recipes} from './yearRecipes';
import {annualContext,answerFile,yearPart} from './yearProject';
import type {Project} from '../project/model';

// Versions used by the 29B release. A later source-topic revision needs a new annual contract.
function versionOf(key:string) {
  if(/\/V4\.[23]$/.test(key)||key==='iot/V2.3')return 3;
  return /\/V(?:1\.(?:[23578])|3\.[1-5]|2\.[1-6S]|4\.[456])$/.test(key)?2:1;
}
export function yearProfile(key:string) {
  const [track,id]=key.split('/') as [ThirdTrack,string], lesson=thirdLesson(track,id), recipe=recipes[id];
  if(!lesson||!recipe)throw Error('Nepoznata godišnja dodjela.');
  const refs=parts(track,lesson).map(r=>{
    const key=r.track+'/'+r.exercise;
    return {key,version:versionOf(key)};
  });
  const selected=[recipe[0],recipe[1],...(recipe[4]?[recipe[4]]:[])].map((s,i)=>{
    const [part,source]=s.split(':'), ref=refs[Number(part)];
    const c=yearConditions[id]?{description:yearConditions[id][i]}:collectionProfile(ref.key,ref.version).criteria.find(c=>c.id===source);
    if(!c)throw Error(key+' · nepoznat kriterij '+s);
    return {part:Number(part),source,id:'dokaz-'+(i+1),description:ref.key.split('/')[1]+' · '+c.description,maxPoints:recipe[4]?[2,2,4][i]:4};
  });
  const criteria=[...selected.map(({id,description,maxPoints})=>({id,description,maxPoints})),{id:'primjena',description:recipe[2],maxPoints:2}];
  return {id:'29B-'+track+'-'+id+'@1',taskKey:key,kind:'annual-third',checkerVersion:'29B.1',targets:['micropython','s3-cpp'],
    title:id+' · '+lesson.title,instructions:lesson.task+' '+lesson.proof,criteria,
    contract:{version:1,scenario:{source:'annual-topic-replay'},refs,selected,question:recipe[2],limits:{wallMsPerTrial:65000}}};
}
interface Report {status:string;criteria?:{id:string;passed:boolean;explanation:string}[];message?:string}
export async function assessYear(key:string,p:Project,run:(key:string,part:Project,version:number)=>Promise<Report>) {
  const profile=yearProfile(key),context=annualContext(p);
  const results:Report[]=[];
  if(context?.key===key){
    for(const [i,ref] of profile.contract.refs.entries()){
      let part:Project;
      try{part=yearPart(p,i);}catch{results[i]={status:'invalid',message:'Ponovno spremi čitljiv projekt ovog dijela.'};continue;}
      results[i]=await run(ref.key,part,ref.version);
      if(!results[i].criteria)throw Error(results[i].message);
    }
  }
  const answer=p.files[answerFile]?.trim().replace(',','.');
  const criteria=profile.criteria.map((c,i)=>{
    const s=profile.contract.selected[i];
    const proof=s&&results[s.part]?.criteria?.find(x=>x.id===s.source);
    const passed=context?.key===key&&(s?proof?.passed===true:!!answer&&/^-?\d+(?:\.\d+)?$/.test(answer)&&Math.abs(Number(answer)-recipes[context.lesson.id][3])<0.000001);
    return {...c,passed,points:passed?c.maxPoints:0,explanation:s?proof?.explanation??'Nedostaje dokaz iz ove teme.':passed?'Računska provjera je točna.':'Provjeri podatke, jedinicu i račun.'};
  });
  return {status:'evaluated',criteria,points:criteria.reduce((n,c)=>n+c.points,0),maxPoints:10,message:'Funkcionalni dokazi i primjena. Nastavnik zasebno pregledava zapisnik obaju sati.'};
}
