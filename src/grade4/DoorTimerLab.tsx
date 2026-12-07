import {download} from '../project/archive';
import {connected,doorTrace,doorTables,doorWires,emptyDoor,type DoorWork,type Wire} from './doorTimer';

export function DoorTimerLab({work,change,disabled}:{work?:DoorWork;change:(w:DoorWork)=>void;disabled:boolean}) {
  const w=work??emptyDoor, tables=doorTables(w);
  const set=(p:Partial<DoorWork>)=>change({...w,...p});
  const wiring=[['reader','OUT čitača'],['servo','PWM upravljača'],['ground','GND čitača i serva']] as const;
  const ready=connected(w);
  function csv(){
    const rows=tables.flatMap(t=>[[t.caption],t.headers,...t.rows,[]]);
    download('U3.2-vrijeme-dozvole.csv','\uFEFF'+rows.map(r=>r.join(';')).join('\r\n'),'text/csv;charset=utf-8');
  }
  return <section className="g4-panel"><details><summary>Radionica · Vrijeme dozvole za ulaz</summary>
    <p>Čitač šalje oznaku upravljaču koji upravlja servom. Takt od 1 MHz daje milijun impulsa u sekundi. Nakon svakih 1000 impulsa brojač c poraste za 1 pa jedan korak traje 1 ms. Kad c dosegne završni broj N, dozvola istječe. Ako se istek i očitanje podudaraju, najprije istječe prethodna dozvola.</p>
    <fieldset disabled={disabled}><legend>Vođeni primjer</legend>
      <label>Dozvola se aktivira u 20. ms, a N je 40. Predvidi c i izlaz (0 ili 1) u 59. i 60. ms.
        <input value={w.guided} maxLength={2000} onChange={e=>set({guided:e.target.value})}/></label>
      {w.guided.trim() && <details><summary>Očitaj vođeni primjer</summary><ul>
        {doorTrace(40,[[20,'A17']],[59,60]).filter(r=>r.ms>=59).map(r=><li key={r.ms}>{r.ms} ms · c = {r.counter} · izlaz = {Number(r.angle>0)}</li>)}
      </ul></details>}
    </fieldset>
    <fieldset disabled={disabled}><legend>Virtualni spoj i predviđanje</legend>
      {wiring.map(([key,label])=><label key={key}>{label} → <select value={w[key]} onChange={e=>set({[key]:e.target.value as Wire,a:false,b:false,checkedEdge:false,first:''})}>
        <option value="">Odaberi odredište</option>{doorWires.map(pin=><option key={pin}>{pin}</option>)}</select></label>)}
      <p role="status">{ready?'Tri su voda spojena na odgovarajuće priključke.':'Spoji čitač s ulazom upravljača, PWM sa signalnim priključkom serva, a oba GND voda sa zajedničkim GND upravljača.'}</p>
      <label>Kako očekuješ da će uređaj reagirati na nepoznatu B04 i na prvi dolazak odobrene A17?
        <textarea value={w.prediction} maxLength={2000} onChange={e=>set({prediction:e.target.value,a:false,b:false,checkedEdge:false,first:''})}/></label>
    </fieldset>
    <fieldset disabled={disabled || !ready}><legend>Dvije usporedive postavke</legend>
      <p>Čitač kreće prazan. U 30. ms dolazi B04, u 60. ms čitač je ponovno prazan, u 120. ms dolazi A17. Nakon uklanjanja u 400. ms, A17 ponovno dolazi u 450. ms. Naredba otvorenom položaju je 90°, a zatvorenom 0°.</p>
      <label>Predviđeni prvi istek za A · N = 250 (ms)<input value={w.expiryA} type="number" step={1} onChange={e=>set({expiryA:e.target.value,a:false,b:false,checkedEdge:false,first:''})}/></label>
      <button type="button" disabled={!w.prediction.trim() || !w.expiryA.trim()} onClick={()=>set({a:true})}>Izvedi pokus s 250 koraka</button>
      {w.a && <><label>Predviđeni prvi istek za B · N = 150 (ms)<input value={w.expiryB} type="number" step={1} onChange={e=>set({expiryB:e.target.value,b:false,checkedEdge:false,first:''})}/></label>
        <button type="button" disabled={!w.expiryB.trim()} onClick={()=>set({b:true})}>Ponovi isti niz sa 150 koraka</button></>}
    </fieldset>
    {tables.map((table,i)=><div className="g4-scroll" key={table.caption} tabIndex={0} role="region" aria-label={table.caption}><table>
      <caption>{table.caption}</caption><thead><tr>{table.headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{table.rows.map(row=><tr key={row[0]}>{row.map((v,j)=>j===0?<th key={j} scope="row">{v}{i===0 && w.first===v?' ◀':''}</th>:<td key={j}>{v}</td>)}</tr>)}</tbody>
    </table></div>)}
    {w.b && <fieldset disabled={disabled}><legend>Dokaz i neovisna proba</legend>
      <label>Označi prvi redak s različitim naredbama servu<select value={w.first} onChange={e=>set({first:e.target.value})}>
        <option value="">Odaberi</option>{tables[0].rows.map(r=><option key={r[0]} value={r[0]}>{r[0]} ms</option>)}</select></label>
      {w.first && <p role="status">{w.first===tables[0].rows.find(r=>r[4]!==r[7])?.[0]?'Označen je prvi različiti izlaz.':'Prati samo stupce Servo A i Servo B, redom od početka.'}</p>}
      <label>S N = 250 prva A17 dolazi u 120. ms. Ukloni je u 330. ms. Predvidi naredbu u 370. ms ako se kartica vratila u 369. ms ili točno u 370. ms.
        <textarea value={w.edgePrediction} maxLength={2000} onChange={e=>set({edgePrediction:e.target.value,checkedEdge:false})}/></label>
      <button type="button" disabled={!w.edgePrediction.trim()} onClick={()=>set({checkedEdge:true})}>Usporedi dva nova dolaska</button>
      <label>Koji neovisni signal potvrđuje jesu li se vrata stvarno otvorila?<input value={w.contact} maxLength={2000} onChange={e=>set({contact:e.target.value})}/></label>
      <label>Objasni učinak promjene završnog broja pomoću dva retka traga.<textarea value={w.explanation} maxLength={2000} onChange={e=>set({explanation:e.target.value})}/></label>
    </fieldset>}
    {tables.length>0 && <button type="button" onClick={csv}>Preuzmi tragove dozvole (CSV)</button>}
    {work && <p>Virtualni spoj, odgovori i izvedeni tragovi ulaze u Word zapisnik vježbe U3.2.</p>}
  </details></section>;
}
