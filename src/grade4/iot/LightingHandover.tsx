import {useState} from 'react';
import {download} from '../../project/archive';
import {embeddedTrial} from './embeddedTrials';
import {Trace} from './TrialTrace';
import type {RowView} from './definitions';
import cards from './embeddedCards.json';

export function LightingHandover({rule,disabled}:{rule:string;disabled:boolean}){
  const [rows,setRows]=useState<RowView[]>(),[message,setMessage]=useState('');
  return <section className="g4-panel"><h3>Primopredaja profila prostora</h3>
    <p>Preuzmi profil prve smjene. U novoj kartici otvori ovu vježbu i učitaj datoteku. Druga smjena primjenjuje uvezeni prag na novi niz osvjetljenja.</p>
    <button disabled={disabled} onClick={()=>download('U9.6-profil.json',JSON.stringify({format:'us2-profil-rasvjete',version:1,rule},null,2),'application/json')}>Izvezi profil prve smjene</button>
    <label>Profil za drugu smjenu<input type="file" accept=".json" disabled={disabled} onChange={async e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
      setRows(undefined);setMessage('');
      try{
        if(file.size>4096)throw Error('Profil je prevelik.');
        const packet=JSON.parse(await file.text());
        if(packet.format!=='us2-profil-rasvjete'||packet.version!==1||!cards['U9.6'].choices.includes(packet.rule))throw Error('Odaberi profil iz vježbe U9.6.');
        setRows(embeddedTrial('U9.6',packet.rule,2));setMessage('Uvezeni profil · '+packet.rule);
      }catch(ex){setMessage(String(ex));}
    }}/></label>
    <p role="status">{message}</p>{rows&&<Trace rows={rows}/>}
  </section>;
}
