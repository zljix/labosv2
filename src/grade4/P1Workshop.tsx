import {download} from '../project/archive';
import {p1Cells,p1Columns,p1Get,p1Rows,p1Slots,p1Titles,p1WordRows,type P1Slot,type P1Work} from './p1Workshop';

export function P1Workshop({work = {},onChange,disabled}:{
  work?: P1Work;onChange:(work:P1Work)=>void;disabled:boolean;
}) {
  const update = (slot:P1Slot, count:number, readId?:number) =>
    onChange({...work,[slot]:{count,...(readId===undefined?{}:{readId})}});
  return <details className="g4-panel"><summary>Radionica P1 · mjerenje tijekom prekida veze</summary>
    <p>Čvor svake minute mjeri vlagu tla. Suha referenca iznosi 800, mokra 200.
      Za ADC očitanje 572 dobivaš 100 × (800 − 572) / (800 − 200) = 38 %. Alarm se uključuje ispod praga.
      U A je veza stalna. U B izostaje u 08:01 i 08:02 UTC. U oba pokusa prag je 30 %.</p>
    <p>Prije prvog prekida predvidi u kojem će se retku razlikovati lokalni i udaljeni podatak.
      Starost je razlika vremena promatranja i vremena udaljenog uzorka. Uzorak je svjež do uključivo 60 s.
      U N zadrži iste ulaze i prekid iz B pa ispitaj učinak promjene praga na 35 %.</p>
    {p1Slots.map((slot,i)=>{
      const trial = work[slot], count = trial?.count ?? 0;
      const trace = p1Rows(slot,count);
      const ready = i === 0 || work[p1Slots[i - 1]]?.count === 4;
      const last = trace.at(-1), response = p1Get(slot,trial);
      return <section key={slot}><h4>{p1Titles[slot]}</h4>
        <button type="button" disabled={disabled || !ready || count === 4}
          onClick={()=>update(slot,count+1,trial?.readId)}>
          {count===4?'Sva četiri mjerenja izvedena':`Izmjeri u 08:0${count} UTC`}
        </button>
        {!ready && <small> Prvo izvedi sva četiri mjerenja u pokusu {p1Slots[i-1]}.</small>}
        {count>0 && <div className="g4-scroll"><table><caption>Trag P1 · pokus {slot}</caption>
          <thead><tr>{p1Columns.slice(1).map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{trace.map(row=><tr key={row.time}>{p1Cells(slot,row).slice(1).map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table></div>}
        {last?.remote && <button type="button" disabled={disabled}
          onClick={()=>update(slot,count,last.remote!.id)}>Preglednik · dohvati /mjerenja/{last.remote.id}</button>}
        {response && <p role="status">{response}</p>}
      </section>;
    })}
    {work.A && <button type="button" onClick={()=>{
      const csv = p1WordRows(work).map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(';')).join('\r\n');
      download('P1_tragovi.csv', '\uFEFF'+csv, 'text/csv;charset=utf-8');
    }}>Preuzmi tragove P1 (CSV)</button>}
    <p>U zaključku označi prvi različit redak A i B, posljednji stari ID i prvi svježi ID nakon povratka.
      Navedi starost u 08:01 i 08:02 te učinak novog praga u 08:03. Izvedeni redci i dohvat spremaju se u zapisnik ove dodjele.</p>
  </details>;
}
