import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import front from './panel-r5.svg?url';
import { r5Jacks, r5JackByTag, validateR5Wires, type R5Controls } from './profiles/r5';
import type { Wire } from './legacy/r4/panel';
import type { R5Scan } from './profiles/runtime-r5';

export type R5Switch = Exclude<keyof R5Controls, 'p1'|'p2'>;
export type R5Momentary = 'START'|'STOP'|'S1'|'S2'|'LS'|'hmiAck'|'hmiReset';
export type R5Press = (key:R5Momentary,source:string,down:boolean)=>void;
export const r5Momentary:readonly R5Momentary[]=['START','STOP','S1','S2','LS','hmiAck','hmiReset'];
export function isR5Momentary(key:R5Switch):key is R5Momentary {
  return r5Momentary.some(k=>k===key);
}
export function r5PressEvents(key:R5Momentary,area:string,press:R5Press){
  const source=(e:PointerEvent<Element>)=>area+'/p'+e.pointerId;
  const release=(e:PointerEvent<Element>)=>press(key,source(e),false);
  function keyboard(e:KeyboardEvent<Element>,down:boolean){
    if(e.key!==' '&&e.key!=='Enter')return;
    e.preventDefault();if(!e.repeat)press(key,area+'/'+e.key,down);
  }
  return {onPointerDown(e:PointerEvent<Element>){if(e.button!==0)return;e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);press(key,source(e),true);},
    onPointerUp:release,onPointerCancel:release,onLostPointerCapture:release,
    onKeyDown:(e:KeyboardEvent<Element>)=>keyboard(e,true),onKeyUp:(e:KeyboardEvent<Element>)=>keyboard(e,false),
    onBlur(){press(key,area+'/ ',false);press(key,area+'/Enter',false);},
    onClick(e:React.MouseEvent<Element>){if(e.detail===0){press(key,area+'/assist',true);press(key,area+'/assist',false);}}};
}
interface Props {
  wires:Wire[]; controls:R5Controls; scan:R5Scan; running:boolean;
  toggle:(key:R5Switch)=>void; press:R5Press;
  setAnalog:(key:'p1'|'p2',value:number)=>void; change:(wires:Wire[])=>void;
  notice:(message:string)=>void; enlarge:()=>void;
}
const hw=[
  {key:'START',x:45,y:285},{key:'STOP',x:105,y:285},{key:'S1',x:165,y:285},
  {key:'S2',x:225,y:285},{key:'SW1',x:285,y:285},{key:'SW2',x:345,y:285},
  {key:'LS',x:93,y:411},{key:'B1',x:227,y:416},
] as const;
const wireKey=(w:Wire)=>[...w].sort().join('|');
export default function PanelDrawingR5({wires,controls,scan,running,toggle,press,setAnalog,change,notice,enlarge}:Props){
  const [first,setFirst]=useState(''),[a,setA]=useState('L13'),[b,setB]=useState('START-A');
  const disabled=controls.s0;
  function connect(x:string,y:string){
    if(disabled){notice('Prije prespajanja postavi S0 na 0.');return;}
    try {const next=validateR5Wires([...wires,[x,y]]);change(next);setFirst('');notice('Spojeno '+x+' → '+y+'.');}
    catch(e){notice((e as Error).message);}
  }
  function pick(tag:string){
    if(disabled)return;
    if(first===tag){setFirst('');return;}
    if(first)connect(first,tag);else {setFirst(tag);setA(tag);}
  }
  function events(key:R5Switch,area:string){
    if(running&&isR5Momentary(key))return r5PressEvents(key,area,press);
    return {onClick:()=>toggle(key),onKeyDown:(e:KeyboardEvent<Element>)=>{
      if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)toggle(key);}
    }};
  }
  function dial(e:PointerEvent<SVGGElement>,key:'p1'|'p2'){
    const matrix=e.currentTarget.getScreenCTM();if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    const angle=Math.atan2(p.x,-p.y)*180/Math.PI;
    if(Math.hypot(p.x,p.y)>=4&&Math.abs(angle)<=138)setAnalog(key,Math.max(0,Math.min(10,Math.round((angle+135)/27*10)/10)));
  }
  return <>
    <div className="plc-panel-scroll">
      <svg viewBox="0 0 700 500" className="plc-panel-svg" aria-label="PLC-700 R5 prednja ploča, 76 priključnica">
        <image href={front} width="700" height="500" pointerEvents="none"/>
        <circle cx="209" cy="126.5" r="1.6" fill={controls.main?'#6cfa7d':'#4a5555'}/>
        <g transform="translate(612 82)" role="button" tabIndex={0} aria-label="S0, radna grana" aria-pressed={controls.s0} {...events('s0','front')}>
          <circle r="17.4" fill="#3c5057" stroke="#263b42"/>
          <g transform={controls.s0?'rotate(40)':'rotate(-40)'}>
            <rect x="-5.4" y="-16" width="10.8" height="32" rx="3.1" fill="#25373e" stroke="#839195"/>
            <path d="M0 -12.4v9" fill="none" stroke="#eff6f3" strokeWidth="3" strokeLinecap="round"/>
          </g>
          <circle r="23" fill="transparent" stroke={controls.s0?'#078a6a':'transparent'}/>
        </g>
        {hw.map(({key,x,y})=><g key={key} role="button" tabIndex={0} aria-label={'Na R5 panelu · '+key}
          aria-pressed={!!controls[key]} {...events(key,'front')}>
          <circle cx={x} cy={y} r={key==='LS'||key==='B1'?24:14} fill={controls[key]?'#94e8ac55':'transparent'}
            stroke={controls[key]?'#078a6a':'transparent'} strokeWidth="2"/>
        </g>)}
        {(['H1','H2','H3','BZ'] as const).map((tag,i)=><circle key={tag} cx={415+i*70} cy="285" r="9.5"
          fill={scan.circuit.electrical.loads[tag]?['#4bff8a','#fff15a','#ff4e49','#a069e5'][i]:['#346848','#8a762e','#843d35','#35434b'][i]}/>)}
        {[0,1].map((i)=>{
          const key=i===0?'p1':'p2',v=controls[key];
          return <g key={key} transform={'translate('+(i===0?578:646)+' 179)'} role="slider" tabIndex={0}
            aria-label={'P'+(i+1)+' · AI'+i} aria-valuemin={0} aria-valuemax={10} aria-valuenow={v}
            style={{touchAction:'none',cursor:'grab'}} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture?.(e.pointerId);dial(e,key);}}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture?.(e.pointerId))dial(e,key);}}
            onKeyDown={e=>{const delta=['ArrowUp','ArrowRight'].includes(e.key)?0.1:['ArrowDown','ArrowLeft'].includes(e.key)?-0.1:0;
              if(delta||e.key==='Home'||e.key==='End'){e.preventDefault();setAnalog(key,e.key==='Home'?0:e.key==='End'?10:Math.max(0,Math.min(10,Math.round((v+delta)*10)/10)));}}}>
            <circle r="33" fill="transparent"/>
            <line x1="0" y1="-8" x2="0" y2="-20" transform={'rotate('+(-135+v*27)+')'} stroke="#baf4e5" strokeWidth="3" strokeLinecap="round"/>
            <text y="39" textAnchor="middle" fill="#183c45" fontSize="6.6">{v.toFixed(1)} V</text>
          </g>;
        })}
        <g transform="translate(348.3 93.5)" role="button" tabIndex={0} aria-label="Povećaj KTP700 Basic PN"
          onClick={enlarge} onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();enlarge();}}}>
          <rect width="152.4" height="91.44" fill={controls.main?'#eaf4ef':'#15232a'}/>
          {controls.main&&<g fontFamily="system-ui" fill="#17453b">
            <rect width="152.4" height="13" fill="#164e54"/><text x="5" y="9" fontSize="6.5" fill="#fff">PLC-700 · R5</text>
            <text x="5" y="26" fontSize="7">I: {Array.from({length:8},(_,i)=>Number(!!scan.sampled['I'+(i+1)])).join(' ')}</text>
            <text x="5" y="40" fontSize="7">Q: {Array.from({length:4},(_,i)=>Number(!!scan.image.bits['Q'+(i+1)])).join(' ')}</text>
            <text x="5" y="54" fontSize="7">AI0 {scan.circuit.analog.AI0} · AI1 {scan.circuit.analog.AI1}</text>
            <text x="5" y="69" fontSize="7">CV {scan.image.count} · {scan.circuit.protectionTripped?'F3 isključena':'S0 '+Number(controls.s0)}</text>
            <text x="5" y="84" fontSize="6">Dodirni za veći prikaz</text>
          </g>}
        </g>
        {wires.map((w,i)=>{
          const x=r5JackByTag.get(w[0])!,y=r5JackByTag.get(w[1])!;
          const bend=Math.min(35,14+Math.abs(x.x-y.x)/14)+(i%3)*3;
          const path='M '+x.x+' '+x.y+' C '+x.x+' '+(x.y-bend)+','+y.x+' '+(y.y-bend)+','+y.x+' '+y.y;
          const color=w.some(t=>/^L\d+$/.test(t))?'#c04738':w.some(t=>/^M\d+$/.test(t))?'#24598a':'#6f4099';
          return <g key={wireKey(w)} pointerEvents="none"><path d={path} fill="none" stroke="#fff" strokeWidth="3.7"/><path d={path} fill="none" stroke={color} strokeWidth="2.1"/></g>;
        })}
        {r5Jacks.map(j=><g key={j.tag} role="button" tabIndex={disabled?-1:0} aria-disabled={disabled}
          aria-label={'R5 priključnica '+j.tag+' · '+j.terminal} className={'plc-jack'+(disabled?' locked':'')}
          onClick={()=>pick(j.tag)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(j.tag);}}}>
          <title>{j.tag} · {j.terminal}</title>
          <circle cx={j.x} cy={j.y} r="7.2" fill="transparent" stroke={first===j.tag?'#007dcd':'transparent'} strokeWidth="3"/>
        </g>)}
      </svg>
    </div>
    <p className="plc-hint">{disabled?'Isključi S0 prije promjene vodova.':first?'Odabrana je '+first+'. Odaberi drugi kraj.':'Odaberi dva kraja voda ili koristi popis.'}</p>
    <div className="plc-actions">
      <label>Prva priključnica<select value={a} disabled={disabled} onChange={e=>{setA(e.target.value);setFirst('');}}>{r5Jacks.map(j=><option key={j.tag} value={j.tag}>{j.tag} · {j.terminal}</option>)}</select></label>
      <label>Druga priključnica<select value={b} disabled={disabled} onChange={e=>{setB(e.target.value);setFirst('');}}>{r5Jacks.map(j=><option key={j.tag} value={j.tag}>{j.tag} · {j.terminal}</option>)}</select></label>
      <button disabled={disabled} onClick={()=>connect(a,b)}>Spoji vod</button>
    </div>
    <details><summary>Spojeni vodovi ({wires.length})</summary><ol className="plc-wires">{wires.map((w,i)=><li key={wireKey(w)}><span>{w.join(' → ')}</span><button disabled={disabled} onClick={()=>change(wires.filter((_,n)=>n!==i))}>Ukloni</button></li>)}</ol></details>
    <div className="plc-actions">{(['p1','p2'] as const).map((key,i)=><label key={key}>P{i+1} · {controls[key].toFixed(1)} V
      <input type="range" min={0} max={10} step={0.1} value={controls[key]} onChange={e=>setAnalog(key,Number(e.target.value))}/></label>)}</div>
  </>;
}
