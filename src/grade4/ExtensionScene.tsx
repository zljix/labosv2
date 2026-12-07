import type {ExtensionId,ExtensionSlot,ExtensionTrace} from './extensionScenarios';

function State({label,value,active}:{label:string;value:string;active?:boolean}) {
  return <div className={'ext-state'+(active?' active':'')}><small>{label}</small><strong>{value}</strong></div>;
}

export function ExtensionScene({id,slot,trace,index,onMove,disabled}:{
  id:ExtensionId;slot:ExtensionSlot;trace:ExtensionTrace;index:number;onMove:(index:number)=>void;disabled:boolean;
}) {
  const {columns,rows}=trace, row=rows[index];
  if (!row) return null;
  return <div className="ext-scene">
    <div className="ext-devices" aria-live="polite">
      {id==='Z3.5' ? <>
        <State label="Odgovor sučelja" value={row[2]}/>
        {([3,4] as const).map(col=><State key={col} label={columns[col]} active={row[col]==='1'} value={row[col]==='1'?'1 · uključeno':'0 · ugašeno'}/>)}
      </> : id==='Z6.6' ? <>
        <State label="Lokalni senzor" value={row[4]}/>
        <State label="Lokalni alarm" active={row[5]==='1'} value={row[5]==='1'?'1 · upozorenje':'0 · miruje'}/>
        <State label="Udaljeni prikaz" value={row[7]+' · '+row[8]}/>
        <State label="Starost" value={row[9]==='—'?'—':row[9]+' s · '+row[10]}/>
      </> : <>
        <State label="Korak provjere" value={row[3]}/>
        <State label="Ishod koraka" value={row[5]}/>
        <State label="Virtualna brava" active={row[6]==='otključano'} value={row[6]}/>
      </>}
    </div>
    <div className="g4-actions">
      <button type="button" disabled={disabled||index===0} onClick={()=>onMove(index-1)}>← Prethodni redak</button>
      <span>{slot} · {index+1} / {rows.length}</span>
      <button type="button" disabled={disabled||index===rows.length-1} onClick={()=>onMove(index+1)}>Sljedeći redak →</button>
    </div>
  </div>;
}
