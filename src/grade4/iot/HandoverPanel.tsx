import {useState} from 'react';
import {download} from '../../project/archive';
import type {RowView} from './definitions';
import {Trace} from './TrialTrace';

async function station<T>(job:unknown){
  const [{inSandbox},{default:worker}]=await Promise.all([import('../sandbox'),import('virtual:labos-grade4-runtime')]);
  return inSandbox<T>(worker,job,28000);
}
export function HandoverPanel({source,disabled,run}:{source:string;disabled:boolean;run:(task:()=>Promise<void>)=>void}){
  const [rows,setRows]=useState<RowView[]>();
  return <section className="g4-panel"><h2>Paket za drugu smjenu</h2>
    <p>Prva smjena izvozi sadržaj koji vraća njezin program. Druga smjena ovdje otvara paket u praznoj bazi. Usporedi ID-eve, vrijeme, jedinicu i vrijednost s tragom koji si predao.</p>
    <button disabled={disabled} onClick={()=>run(async()=>{
      const paket=await station({handover:'export',source});
      download('I14.3-primopredaja.json',JSON.stringify({format:'labos-primopredaja',version:1,paket},null,2),'application/json');
    })}>Izvezi paket za drugu smjenu</button>
    <label>Otvori primopredaju u praznoj sesiji<input type="file" accept=".json,application/json" disabled={disabled} onChange={e=>{
      const file=e.target.files?.[0];e.target.value='';if(!file)return;
      setRows(undefined);
      run(async()=>{
        if(file.size>500000)throw Error('Paket za primopredaju smije imati do 500 kB.');
        const contents=JSON.parse(await file.text());
        if(contents.format!=='labos-primopredaja'||contents.version!==1)throw Error('Odaberi paket izvezen u vježbi I14.3.');
        setRows(await station<RowView[]>({handover:'import',packet:contents.paket}));
      });
    }}/></label>
    {rows&&<details open><summary>Trag nove smjene iz uvezene datoteke</summary><Trace rows={rows}/></details>}
  </section>;
}
