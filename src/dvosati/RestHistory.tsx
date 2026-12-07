import {useState} from 'react';
import {exchange,exchangeSummary,restColumns,type RestRow} from './restEvidence';

export function RestHistory({rows,onGet,disabled}:{rows:RestRow[];onGet?:(id:string)=>void;disabled?:boolean}){
  const [picked,setPicked]=useState<number|null>(null);
  const index=picked!==null && picked<rows.length?picked:rows.length-1;
  const active=rows[index];
  if(!active)return <p>Pošalji uzorak s čvora kako bi otvorio prvu razmjenu.</p>;
  const message=exchange(active), client=rows.filter(row=>row.o.kind==='get').at(-1);
  return <>
    <div className="g4-scroll" role="region" aria-label="Dnevnik zahtjeva" tabIndex={0}><table>
      <caption>Zahtjevi i odgovori redom primitka</caption>
      <thead><tr>{restColumns.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((row,i)=><tr key={i}>{exchangeSummary(row,i).map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
    </table></div>
    <label>Prikaži razmjenu<select value={picked===null||picked>=rows.length?'latest':picked} onChange={e=>setPicked(e.target.value==='latest'?null:Number(e.target.value))}>
      <option value="latest">Prati posljednji zahtjev</option>
      {rows.map((r,i)=><option value={i} key={i}>{i+1}. {exchange(r).request} · {r.id} · HTTP {r.status}</option>)}
    </select></label>
    <div className="rest-exchange">
      <section><h4>{active.o.kind==='send'?'Zahtjev čvora':'Zahtjev preglednika'}</h4>
        <p>{message.request}</p>{message.body?<pre>{JSON.stringify(message.body,null,2)}</pre>:<p>ID uzorka nalazi se u putanji. Zahtjev GET nema tijelo.</p>}
      </section>
      <section><h4>Odgovor poslužitelja</h4><p>HTTP {active.status} · nakon ovog zahtjeva pohranjeno {active.count}</p>
        {message.location && <><p><code>Location: {message.location}</code></p>
          {onGet && <button type="button" disabled={disabled} onClick={()=>onGet(active.id)}>Dohvati zapis s adrese iz zaglavlja Location</button>}</>}
        <pre>{JSON.stringify(message.response,null,2)}</pre>
      </section>
    </div>
    <section><h4>Simulirani preglednik · posljednji dohvat</h4>
      {client?<><p>GET /mjerenja/{client.id} · HTTP {client.status}</p><pre>{JSON.stringify(exchange(client).response,null,2)}</pre></>:
        <p>Preglednik još nije poslao zahtjev GET.</p>}
    </section>
  </>;
}
