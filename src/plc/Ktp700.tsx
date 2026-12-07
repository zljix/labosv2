import { useState } from 'react';
import type { R5Controls } from './profiles/r5';
import type { R5Scan } from './profiles/runtime-r5';
import {r5PressEvents,type R5Press,type R5Switch} from './PanelDrawingR5';

export default function Ktp700({controls,scan,running,press,toggle,packing}:{controls:R5Controls;scan:R5Scan;
  running:boolean;press:R5Press;toggle:(key:R5Switch)=>void;packing:boolean}){
  const [tab,setTab]=useState<'io'|'process'|'diag'>('io');
  const bits=(prefix:'I'|'Q',n:number)=>Array.from({length:n},(_,i)=>{
    const key=prefix+(i+1),on=!!(prefix==='I'?scan.sampled[key]:scan.image.bits[key]);
    return <span className={'plc-r5-bit'+(on?' active':'')} key={key}>{key} <strong>{Number(on)}</strong></span>;
  });
  return <section className="plc-r5-hmi" aria-label="KTP700 Basic PN, lokalni nastavni HMI">
    <div className="plc-r5-hmi-top"><strong>SIEMENS</strong><span>SIMATIC HMI · KTP700 Basic PN</span></div>
    {!controls.main?<div className="plc-r5-hmi-off">Zaslon bez glavnog napajanja</div>:
      <div className="plc-r5-hmi-screen">
        <div className="plc-actions">{([['io','Ulazi i izlazi'],['process','Pokus'],['diag','Dijagnostika']] as const).map(([id,title])=>
          <button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{title}</button>)}</div>
        {tab==='io'&&<><h3>Procesna slika ulaza</h3><div className="plc-r5-bits">{bits('I',8)}</div>
          <h3>Naredbe izlazima</h3><div className="plc-r5-bits">{bits('Q',4)}</div>
          <p>AI0 / IW64: <strong>{scan.circuit.analog.AI0}</strong> · AI1 / IW66: <strong>{scan.circuit.analog.AI1}</strong></p></>}
        {tab==='process'&&<><h3>{packing?'Virtualna linija za pakiranje':'Stanje pokusa'}</h3>
          <p>CV = <strong>{scan.image.count}</strong> · ciklus {scan.index} · {scan.time} ms</p>
          <p>{scan.image.messages.join(' · ')||'Nema aktivne poruke.'}</p>
          {packing&&<><p>TRAKA (Q1): {Number(!!scan.image.bits.Q1)} · PUNO (Q2): {Number(!!scan.image.bits.Q2)} · ALARM (Q3): {Number(!!scan.image.bits.Q3)}</p>
            <p>Opaženi pogon: {scan.circuit.electrical.loads.H1?'radi':'miruje'} · zujalica: {scan.circuit.electrical.loads.BZ?'aktivna':'miruje'}</p>
            <div className="plc-actions">{(['hmiAck','hmiReset'] as const).map((key,i)=><button key={key}
              aria-pressed={!!controls[key]} {...(running?r5PressEvents(key,'hmi',press):{onClick:()=>toggle(key)})}>{i===0?'Potvrdi alarm · ACK':'Nova serija · RESET'}</button>)}</div></>}
        </>}
        {tab==='diag'&&<><h3>Radna grana i zaštita</h3><p>+24L: {scan.circuit.branchPowered?'24 V':'0 V'} · F3: {scan.circuit.protectionTripped?'isključena':'spremna'}</p>
          <p>{scan.circuit.electrical.fault||'Nema prijavljenog kvara.'}</p><p>R1 {Number(scan.circuit.electrical.relays[0])} · R2 {Number(scan.circuit.electrical.relays[1])} · B1 {Number(scan.circuit.electrical.sensor)}</p></>}
      </div>}
  </section>;
}
