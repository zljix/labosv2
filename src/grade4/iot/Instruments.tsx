import {useEffect,useRef,useState} from 'react';
import {appAsset} from '../../platform/assets';
import {gestureStep} from './shared';
import type {WorkshopId} from './definitions';

export function Instruments({id,rule}:{id:WorkshopId;rule:string}) {
  if(id==='Z2.4')return <ClockPlot rule={rule}/>;
  if(id==='Z2.5')return <TemperaturePlot rule={rule}/>;
  if(id==='Z1.5')return <TouchPad key={rule} rule={rule}/>;
  if(id==='Z3.3')return <Recordings/>;
  return null;
}
function TemperaturePlot({rule}:{rule:string}){
  const [end,setEnd]=useState(8);
  const x=(t:number)=>38+t*26;
  const y=(v:number)=>106-(v-18)*5;
  return <figure className="iot-plot"><figcaption>Temperatura između mjerenja</figcaption>
    <svg viewBox="0 0 330 140" role="img" aria-label={'Temperatura je iznad 30 stupnjeva od 2 do '+end+' sekundi.'}>
      {rule==='Udio vremena'&&<rect x={x(2)} y={y(32)} width={x(end)-x(2)} height={y(18)-y(32)} fill="#cae7dd"/>}
      <path d="M38 10 V106 H305" fill="none" stroke="#264253"/>
      <line x1="38" x2="300" y1={y(30)} y2={y(30)} stroke="#a34622" strokeDasharray="4 3"/>
      <path d={'M38 '+y(20)+' H'+x(2)+' V'+y(32)+' H'+x(end)+' V'+y(20)+' H'+x(10)} fill="none" stroke="#146955" strokeWidth="3"/>
      {[0,2,end,10].map((t,i)=><g key={i}><circle cx={x(t)} cy={y(i===1?32:20)} r="3" fill="#146955"/><text x={x(t)} y="122" textAnchor="middle">{t}</text></g>)}
      <text x="4" y={y(20)+3}>20</text><text x="4" y={y(30)+2}>30</text><text x="3" y="13">°C</text><text x="306" y="122">s</text>
    </svg>
    <label>Vrijeme trećeg uzorka u oglednom grafu · {end} s<input type="range" min="3" max="9" value={end} onChange={e=>setEnd(+e.target.value)}/></label>
    <p>{rule==='Udio vremena'?(end-2)+' od 10 s iznad praga.':'Jedan od četiri uzorka iznad praga.'} Vremena ocjenjivanih pokusa navedena su u početnim uvjetima.</p>
  </figure>;
}
function ClockPlot({rule}:{rule:string}){
  const [overlay,setOverlay]=useState(false);
  const delta=rule.startsWith('Oduzmi')?-5:rule.startsWith('Dodaj')?5:0;
  const x=(t:number)=>40+t*9;
  return <figure className="iot-plot"><figcaption>Svjetlosni impulsi i temperaturni vrhovi</figcaption>
    <label><input type="checkbox" checked={overlay} onChange={e=>setOverlay(e.target.checked)}/> Preklopi vremenske crte čvorova</label>
    <svg viewBox="0 0 330 116" role="img" aria-label={'Vrhovi na zajedničkom prikazu su u 9 i '+(12+delta)+' sekundi.'}>
      {[[2,18,9],[7+delta,23+delta,12+delta]].map(([p,q,peak],i)=>{
        const y=overlay?60:34+i*36,c=i?'#b05126':'#146955';
        return <g key={i}><line x1="35" x2="298" y1={y} y2={y} stroke={c} strokeDasharray={i?'5 3':undefined}/>
          <text x={i&&overlay?5:6} y={y+(i&&overlay?13:-4)} fill={c}>P{i+1}</text>
          {[p,q].map(t=><circle key={t} cx={x(t)} cy={y} r={i?3:6} fill={c}/>)}
          <path d={'M'+(x(peak)-5)+' '+y+' l5 -11 l5 11 Z'} fill={c}/></g>;
      })}
      {[0,5,10,15,20,25].map(t=><text x={x(t)} y="101" textAnchor="middle" key={t}>{t}</text>)}<text x="300" y="101">s</text>
    </svg><p>Krug označava zajednički impuls, a trokut temperaturni vrh. Na izvornim satovima prvi je impuls u 2 s i 7 s.</p>
  </figure>;
}
function Recordings(){
  const examples=[['iskljuci','Isključi.','uključi','0,65'],['iskljuci','Isključi.','isključi','0,80'],['nepoznato','Nepoznata naredba.','upit','0,98'],['ukljuci','Uključi.','uključi','0,76'],['iskljuci','Isključi.','isključi','0,49'],['ukljuci','Uključi.','uključi','0,93']];
  const [i,setI]=useState(0);const [file,intent,word,score]=examples[i];
  return <div><label>Snimljena naredba<select value={i} onChange={e=>setI(+e.target.value)}>{examples.map((r,j)=><option key={j} value={j}>{j+1} · {r[1]}</option>)}</select></label>
    <audio key={file} controls preload="none" src={appAsset('pokusi/putanje4/'+file+'.mp3')} aria-label={'Poslušaj naredbu '+(i+1)}/>
    <p>Govornikova namjera · {intent} Prijepis sustava · {word}. Pouzdanost · {score}.</p></div>;
}
function TouchPad({rule}:{rule:string}){
  const [count,setCount]=useState(0),[label,setLabel]=useState('Tipka je otpuštena.');
  const state=useRef({pressed:false,beganInside:false,inside:false});
  const timer=useRef<ReturnType<typeof setInterval>|undefined>(undefined);
  const stop=()=>{clearInterval(timer.current);timer.current=undefined;};
  useEffect(()=>stop,[]);
  function sample(down:boolean,inside:boolean){
    const s=state.current,step=gestureStep(rule,s.pressed,s.beganInside,down,inside);
    state.current={...step,inside};
    if(step.fire)setCount(v=>v+1);
    setLabel((down?'Dodir':'Otpuštanje')+(inside?' u zoni':' izvan zone')+(step.fire?' · izdana naredba.':' · bez naredbe.'));
  }
  function begin(){if(state.current.pressed)return;sample(true,true);timer.current=setInterval(()=>sample(true,state.current.inside),400);}
  function end(inside:boolean){if(state.current.pressed)sample(false,inside);stop();}
  return <div><button className="iot-touch" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);begin();}}
    onPointerMove={e=>{if(!state.current.pressed)return;const r=e.currentTarget.getBoundingClientRect();state.current.inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;}}
    onPointerUp={()=>end(state.current.inside)} onPointerCancel={()=>end(false)} onBlur={()=>end(false)}
    onKeyDown={e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();begin();}}} onKeyUp={e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();end(true);}}}>Dodirna tipka rasvjete</button>
    <p>{label} Broj naredbi · {count}. Razmak očitanja je 400 ms.</p></div>;
}
