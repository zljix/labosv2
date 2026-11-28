import {useState} from 'react';
import type {Project} from '../project/model';
import type {LiveInput} from '../circuit/model';
import {captureBuild, localBuildFile} from '../grading/local';
import {labSupportSnapshot, trialFile, trialSnapshot} from '../grading/snapshot';
import {displayLabel, usesDisplayLabel} from '../grading/displayLabel';
import {plcFiles, type LabId} from './ursLab';

export type SaveCapture = (files: Record<string,string>, source: Project) => Promise<void>;
export const captureKey = (level:number, file:string) => 'P'+level+'-'+file;
export function labFiles(id:LabId, p:Project) { return id === 'LV16' ? plcFiles : [p.entryFile]; }
export function labSaved(id:LabId, p:Project, level:number) {
  return labFiles(id,p).every(f => !!p.files[captureKey(level, id==='LV16'?f:'program.txt')]?.trim());
}
export function savedSupport(id:LabId, p:Project, level:number, version:number) {
  const label = level===1 && version>=2 && usesDisplayLabel(id) ? displayLabel(id,p.files['oznaka-prikaza.txt'] ?? '') : undefined;
  if (label === '') throw Error('Upiši valjano ime ili inicijale u uputama za P1. Zatim provjeri oznaku za zaslon.');
  return labSupportSnapshot(p,label);
}
function SaveButton({name,receipt,record,disabled=false,replace=false}:{name:string;receipt:string;record:()=>Promise<void>;disabled?:boolean;replace?:boolean}) {
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [confirm,setConfirm]=useState(false);
  async function save() {
    setBusy(true);setError('');setConfirm(false);
    try { await record(); } catch(e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="capture-button"><button disabled={busy||disabled} onClick={()=>{if(replace){setError('');setConfirm(true);}else void save();}}>
    {busy?'Spremanje…':name}</button>
    {confirm&&<div><p>Zamijeniti spremljenu inačicu ovoga pokusa?</p><button onClick={()=>void save()}>Potvrdi zamjenu</button> <button onClick={()=>setConfirm(false)}>Odustani</button></div>}
    <small role="status">{error||receipt}</small>
  </div>;
}
export interface PracticeRun {runSource?:Project; inputs:Record<string,LiveInput>; consoleText:string}
export function PracticeCapture({project,index,run,save}:{project:Project;index:number;run:PracticeRun;save:SaveCapture}) {
  const textFile=index?'izmijenjeni-pokus.txt':'pocetni-pokus.txt', title=index?'Izmijenjeni pokus':'Početni pokus';
  const captured=!!project.files[trialFile(index)];
  async function record() {
    if (!run.runSource || trialSnapshot(run.runSource)!==trialSnapshot(project)) throw Error('Pokreni trenutačnu inačicu programa i sklopa prije spremanja pokusa.');
    const lines=run.consoleText.trim().split('\n').filter(l=>l&&!l.startsWith('ESP32-S3 funkcionalni WASM ·')).slice(-12).join('\n');
    if(!lines) throw Error('Pokreni program i pričekaj prvi ispis.');
    const files:Record<string,string>={[textFile]:lines,[trialFile(index)]:trialSnapshot(run.runSource,run.inputs)};
    const artifact=await captureBuild(run.runSource);
    if(artifact) files[localBuildFile(false,index)]=JSON.stringify(artifact);
    await save(files,project);
  }
  return <SaveButton name={index?'Zabilježi izmijenjeni pokus':'Zabilježi početni pokus'} record={record}
    receipt={captured?title+' spremljen u projektu.':''} replace={captured}/>;
}
export function LabCapture({id,project,level,version,save,fromOutput=false,runSource}:{id:LabId;project:Project;level:number;version:number;save:SaveCapture;fromOutput?:boolean;runSource?:Project}) {
  const files=labFiles(id,project), exists=labSaved(id,project,level);
  const key=(f:string)=>captureKey(level,id==='LV16'?f:'program.txt');
  let support:string|undefined;
  try {support=savedSupport(id,project,level,version);} catch { /* The action describes the missing label. */ }
  const same=exists && support!==undefined && project.files['P'+level+'-sklop.json']===support && files.every(f=>project.files[key(f)]===project.files[f]);
  async function record() {
    if(!version) throw Error('Za spremanje ovoga pokusa otvori izdanje Labosa s rubrikom ove dodjele.');
    if(fromOutput && (!runSource || trialSnapshot(runSource)!==trialSnapshot(project) || !files.every(f=>project.files[f]===runSource.files[f])))
      throw Error('Pokreni trenutačni program prije spremanja iz Izlaza.');
    if(files.some(f=>!project.files[f]?.trim())) throw Error('Najprije upiši cijeli program.');
    const snapshot=Object.fromEntries(files.map(f=>[key(f),project.files[f]]));
    snapshot['P'+level+'-sklop.json']=savedSupport(id,project,level,version);
    const artifact=await captureBuild(runSource??project);
    if(artifact)snapshot[localBuildFile(true,level-1)]=JSON.stringify(artifact);
    await save(snapshot,project);
  }
  return <SaveButton name={same?'Trenutačni program spremljen je za P'+level:'Spremi trenutačni program za P'+level}
    record={record} disabled={same} replace={exists&&!same} receipt={exists?'P'+level+' spremljen u projektu.':''}/>;
}
export function OutputCapture({lab,project,version,run,save,go}:{lab?:LabId;project:Project;version:number;run:PracticeRun;save:SaveCapture;go:(step:number)=>void}) {
  const current=lab?([1,2,3].find(n=>!labSaved(lab,project,n))??3):(!project.files[trialFile(0)]?1:2);
  const [level,setSelected]=useState(current);
  const finished=lab?labSaved(lab,project,level):!!project.files[trialFile(level-1)];
  return <div className="output-capture">
    <label>Spremi uz <select value={level} onChange={e=>setSelected(Number(e.target.value))}>
      {(lab?['P1','P2','P3']:['Početni pokus','Izmijenjeni pokus']).map((s,i)=><option value={i+1} key={s}>{s}</option>)}
    </select></label>
    {lab?<LabCapture key={level} id={lab} project={project} level={level} version={version} fromOutput runSource={run.runSource} save={save}/>
      :<PracticeCapture key={level} project={project} index={level-1} run={run} save={save}/>}
    <button onClick={()=>go(finished?Math.min(3,level+1):level)}>{finished&&level<3?'Nastavi na sljedeći korak':'Vrati se na uputu'}</button>
  </div>;
}
