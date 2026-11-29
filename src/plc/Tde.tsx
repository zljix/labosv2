import {useEffect,useState} from 'react';
import type {Controls,Device} from './panel';
export const tdeKeys=['F1','F2','F3','F4'] as const;
export interface TdeFrame {messages:string[];count:number;controls:Controls;time:number}
export function Tde({frame,press}:{frame:TdeFrame;press:(id:Device)=>void}){
  return <section className="plc-tde" aria-label="LOGO! TDE"><div className="plc-tde-display">
    <strong>LOGO! TDE</strong>{frame.messages.length?frame.messages.map((s,i)=><span key={i}>{s}</span>):<span>Čeka poruku programa</span>}
    <small>{frame.time} ms · brojilo {frame.count}</small></div>
    <div className="plc-actions">{tdeKeys.map(k=><button key={k} aria-pressed={!!frame.controls[k]} onClick={()=>press(k)}>{k}</button>)}</div>
  </section>;
}
export default function DetachedTde({token}:{token:string}){
  const [frame,setFrame]=useState<TdeFrame>(),[lost,setLost]=useState(false);
  useEffect(()=>{
    const main=window.opener;
    if(!main){setLost(true);return;}
    const receive=(e:MessageEvent)=>{
      if(e.origin===location.origin&&e.source===main&&e.data?.token===token&&e.data.type==='plc-frame'){
        setFrame(e.data.frame);setLost(false);
      }
    };
    window.addEventListener('message',receive);
    const hello=()=>{if(main.closed)setLost(true);else main.postMessage({type:'plc-hello',token},location.origin);};
    hello();const timer=window.setInterval(hello,1500);
    return ()=>{clearInterval(timer);window.removeEventListener('message',receive);};
  },[token]);
  return <main className="plc-detached"><h1>Izdvojeni TDE</h1>{lost?<p>Glavna kartica pokusa je zatvorena.</p>:frame?
    <Tde frame={frame} press={key=>window.opener?.postMessage({type:'plc-key',token,key},location.origin)}/>:<p>Povezivanje s glavnom karticom…</p>}</main>;
}
