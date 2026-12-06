import {useState} from 'react';
import type { Draft } from './drafts';
import { wiring, runTouchBus, touchInputs, busColumns, busRow } from './touchBus';
import { ResultTable } from './ResultTable';

export function TouchBusLab({d, change, disabled}:{d:Draft;change:(patch:Partial<Draft>)=>void;disabled:boolean}) {
  const [probe,setProbe]=useState<{x:number;y:number}|null>(null);
  const inputs=touchInputs(d.path);
  const choose=(key:string,value:string)=>change({inputs:{...d.inputs,[key]:value}});
  return <section className="g4-panel lesson-scene">
    <h2 id="g4-kontekst" tabIndex={-1}>{d.path==='iot2'?'Nadzorni zaslon plastenika':'Upravljačka ploča svjetiljke'}</h2>
    <p>ILI9341 crta sliku. XPT2046 mjeri položaj prsta i vraća dva 12-bitna broja. Oba sklopa dijele takt i podatkovne vodove SPI. Signal CS odabire sklop dok je na niskoj razini.</p>
    <p>Primjer: tijekom pisanja upravljač spušta GPIO5. Ako je TFT.CS spojen na GPIO5, zaslon prima naredbu i prikazuje znak +. Za čitanje dodira upravljač spušta GPIO6. Prati na koji je izlaz spojen TOUCH.CS.</p>
    <ol><li>0–10 min · Pregledaj shemu i predvidi stiže li prvi dodir. Tipkama 1–3 na kiosku ispituješ pojedino mjesto.</li>
    <li>10–25 min · Prati primjer od GPIO5 do simbola i pronađi povratni podatkovni vod.</li>
    <li>25–50 min · Izvedi početni niz, zabilježi A i spremi rad do 45. minute. Po povratku otvori tablicu i očitaj odabrani sklop.</li>
    <li>50–75 min · Promijeni samo vod TOUCH.CS, izvedi isti niz i zabilježi B. Provjeri tri para i ostaje li simbol vidljiv.</li>
    <li>75–90 min · Usporedi prva različita očitanja, ispuni dokaz i u zaključku objasni uzrok. Preuzmi zapisnik i predaj spremljeni rad.</li></ol>
    <fieldset disabled={disabled}><legend id="g4-pokus" tabIndex={-1}>Virtualni kiosk · shema i sonda</legend>
    <label>Predviđanje za prvi dodir u A <select disabled={!!d.experiments?.A} value={String(d.inputs.prediction)} onChange={e=>choose('prediction',e.target.value)}>
      <option value="">Odaberi</option><option>stiže</option><option>izostaje</option></select></label>
    <label>Vod TOUCH.CS <select value={d.source===wiring(6)?6:4} onChange={e=>change({source:wiring(Number(e.target.value)),frames:[]})}>
      <option value={4}>GPIO4</option><option value={6}>GPIO6</option></select></label>
    <pre>{d.source}</pre>
    <div style={{position:'relative',width:'min(100%, 240px)',aspectRatio:'240 / 320',background:'#18334a',color:'white',border:'2px solid #547485'}}>
      <strong aria-label="Simbol na zaslonu">{d.frames.at(-1)?.output.symbol ? '+' : ''}</strong>
      {inputs.slice(1).map((u,i)=><button key={i} style={{position:'absolute',left:Number(u.x)/239*100+'%',top:Number(u.y)/319*100+'%',transform:'translate(-50%, -50%)'}}
        onClick={()=>setProbe({x:Number(u.x),y:Number(u.y)})} aria-label={'Ispitaj mjesto '+(i+1)}>{i+1}</button>)}
    </div>
    {probe && <p role="status">Sonda na ({probe.x}, {probe.y}) · {busRow(runTouchBus(d.source,[inputs[0],{...inputs[1],...probe}])[1]).slice(2).join(' · ')}</p>}
    <button onClick={()=>change({frames:runTouchBus(d.source,inputs)})}>Iscrtaj simbol i izvedi tri dodira</button>
    {!!d.frames.length && <ResultTable frames={d.frames} columns={busColumns} row={busRow} caption="Sonda zajedničke sabirnice"/>}
    <label>Prva razlika između A i B (ms) <input value={String(d.inputs.firstMs)} onChange={e=>choose('firstMs',e.target.value.trim())}/></label>
    <label>Prvi primljeni par u B (X, Y) <input placeholder="npr. 200, 250" value={String(d.inputs.pair)} onChange={e=>choose('pair',e.target.value)}/></label>
    </fieldset></section>;
}
