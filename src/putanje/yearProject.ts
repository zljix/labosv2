import {parseProject, type Project} from '../project/model';
import {cleanCollectionSources} from '../platform/collectionPrivacy';
import {parts, thirdLesson, type ThirdLesson, type ThirdTrack} from './plan';
import {recipes} from './yearRecipes';

export const yearFile = 'godisnji-plan.json';
export const answerFile = 'godisnji-odgovor.txt';
export const noteFiles = ['godisnji-prvi-sat.txt','godisnji-drugi-sat.txt'];
interface Manifest {key:string; identities:string[]}
function shared(name:string) {
  return name.startsWith('godisnji-') || name.startsWith('godisnji/') || name.startsWith('school-');
}
function matchesPart(stored:string,expected:string){
  if(stored===expected)return true;
  try {
    const {networkMode,...identity}=JSON.parse(stored);
    return identity.track==='iot'&&identity.exercise==='V2.3'&&['http','mqtt'].includes(networkMode)&&JSON.stringify(identity)===expected;
  }catch{return false;}
}
export function annualContext(p:Project) {
  try {
    const m:Manifest=JSON.parse(p.files[yearFile]);
    const [track,id]=m.key.split('/') as [ThirdTrack,string];
    if (!['us','iot'].includes(track) || !Object.hasOwn(recipes,id)) return;
    const lesson=thirdLesson(track,id);
    if(!lesson) return;
    const refs=parts(track,lesson);
    if(!Array.isArray(m.identities)||m.identities.length!==refs.length||!refs.every((r,i)=>{
      const s=JSON.parse(m.identities[i]);
      return s.track===r.track && s.exercise===r.exercise && s.simulation===1 &&
        s.edition===(p.language==='micropython'?'MicroPython':'Arduino') && !s.pilotId;
    })) return;
    const active=m.identities.findIndex(stamp=>matchesPart(p.files['zbirka.json'],stamp));
    if(active>=0)return {key:m.key,track,lesson,refs,active,identities:m.identities};
  } catch {}
}
function prefix(i:number){return 'godisnji/dio-'+i+'-';}
function stash(p:Project,i:number) {
  const clean={...p, files:Object.fromEntries(Object.entries(p.files).filter(([n])=>!shared(n)))};
  cleanCollectionSources(clean);
  const text=JSON.stringify({files:clean.files,circuit:p.circuit});
  // At most four UTF-8 bytes per JS character. Each slice fits the project file limit.
  const chunks:Record<string,string>={};
  for(let n=0;n*28000<text.length;n++) chunks[prefix(i)+n+'.txt']=text.slice(n*28000,(n+1)*28000);
  return chunks;
}
export function makeYearProject(track:ThirdTrack,lesson:ThirdLesson,projects:Project[]) {
  const p=structuredClone(projects[0]);
  p.title=lesson.id+' · '+lesson.title;
  p.files[yearFile]=JSON.stringify({key:track+'/'+lesson.id,identities:projects.map(x=>x.files['zbirka.json'])});
  projects.slice(1).forEach((part,i)=>Object.assign(p.files,stash(part,i+1)));
  return parseProject(p);
}
export function yearPart(p:Project,i:number) {
  const context=annualContext(p);
  if(!context || !context.refs[i])throw Error('Dio ne pripada ovoj dodjeli.');
  const files=Object.fromEntries(Object.entries(p.files).filter(([n])=>!shared(n)));
  let circuit=p.circuit, partFiles=files;
  if(i!==context.active){
    const chunks=Object.keys(p.files).filter(n=>n.startsWith(prefix(i)));
    const text=chunks.map((_,n)=>p.files[prefix(i)+n+'.txt']??'').join('');
    const saved=JSON.parse(text);
    if(!saved.files||Object.keys(saved.files).some(shared))throw Error('Neispravan zapis dijela.');
    partFiles=saved.files;circuit=saved.circuit;
  }
  if(!matchesPart(partFiles['zbirka.json'],context.identities[i]))throw Error('Spremljeni projekt ne odgovara temi.');
  return parseProject({...p,files:partFiles,circuit,settings:{...p.settings,activeFile:p.entryFile}});
}
export function switchYearPart(p:Project,i:number) {
  const context=annualContext(p), dest=yearPart(p,i);
  if(!context || context.active===i)return p;
  const retained=Object.fromEntries(Object.entries(p.files).filter(([n])=>shared(n)&&!n.startsWith(prefix(i))&&!n.startsWith(prefix(context.active))));
  return parseProject({...p,circuit:dest.circuit,files:{...retained,...stash(p,context.active),...dest.files},
    settings:{...p.settings,activeFile:p.entryFile}});
}
