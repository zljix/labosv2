import {useState} from 'react';

const readings = [4,2,0,null,3,6,85,9,18,8];
const timeLabel = (index:number) => '08:' + String(index*2).padStart(2,'0');
const kinds = ['izmjerena nula','izostalo očitanje','izvan raspona','valjano nenulto očitanje'];
const pointX = (i:number) => 38 + i * 36;
const pointY = (value:number) => 100 - 3.8 * value;
const inRange = (value:number|null): value is number => value !== null && value >= -10 && value <= 50;

function T1Plot({selected}:{selected:number}) {
  return <figure style={{margin:'1rem 0'}}>
    <svg viewBox="0 0 400 138" style={{width:'100%',maxWidth:'36rem'}} role="img"
      aria-label={'Temperatura T1 u °C kroz vrijeme. Odabrano vrijeme '+timeLabel(selected)+'. Prihvaćene vrijednosti prikazane su točkama i spojene samo ako su uzastopne.'}>
      <rect x="34" y="12" width="344" height="100" fill="#fafcfb" stroke="#a9b9b8"/>
      {[0,10,20].map(v=><g key={v}><line x1="34" x2="378" y1={pointY(v)} y2={pointY(v)} stroke="#d3dddb"/>
        <text x="29" y={pointY(v)+4} textAnchor="end" fill="#253b3a" fontSize="11">{v}</text></g>)}
      <text x="9" y="12" fill="#253b3a" fontSize="11">°C</text>
      {readings.map((value,i)=>{
        if (!inRange(value)) return null;
        const previous=readings[i-1];
        return <g key={i}>{i>0 && inRange(previous) && <line x1={pointX(i-1)} x2={pointX(i)} y1={pointY(previous)} y2={pointY(value)} stroke="#15655e" strokeWidth="2"/>}
          <circle cx={pointX(i)} cy={pointY(value)} r="3.5" fill="#15655e"/></g>;
      })}
      <line x1={pointX(selected)} x2={pointX(selected)} y1="13" y2="112" stroke="#9c491b" strokeDasharray="3 3"/>
      {[0,2,4,6,9].map(i=><text key={i} x={pointX(i)} y="129" textAnchor="middle" fill="#253b3a" fontSize="10">{timeLabel(i)}</text>)}
    </svg>
    <figcaption>T1 · točke su prihvaćena mjerenja. Okomita crta prati odabrani trenutak.</figcaption>
  </figure>;
}

export function T1Samples({note,disabled,onSave}:{note:string;disabled:boolean;onSave:(note:string)=>void}) {
  const [index,setIndex] = useState(0), [answer,setAnswer] = useState(''), [feedback,setFeedback] = useState('');
  const value = readings[index];
  const shown = value===null?'prazno polje':value+' °C';
  const expected = value===null?kinds[1]:value===0?kinds[0]:value < -10 || value > 50?kinds[2]:kinds[3];
  function record() {
    const line = 'T1 · '+timeLabel(index)+' · '+shown+' · moja oznaka: '+answer;
    if (!note.split('\n').includes(line)) onSave(note ? note+'\n'+line : line);
    setFeedback((answer===expected?'Oznaka odgovara očitanju.':'Provjeri granice i razliku između praznog polja i nule.')+' Redak je dodan u zapisnik.');
  }
  return <details><summary>Radionica T1 · označi nulu, prekid i nevaljano mjerenje</summary>
    <p>Za ovaj niz T1 vrijedi raspon od −10 do 50 °C uključivo. Usporedi očitanja u 08:04, 08:06 i 08:12.
      Prazno polje znači da mjerenje nedostaje. Odaberi trenutak, označi očitanje i priloži redak zapisniku.</p>
    <fieldset disabled={disabled}>
      <legend>Očitanja senzora T1</legend>
      <label>Vrijeme mjerenja<select aria-label="Vrijeme mjerenja T1" value={index} onChange={e=>{setIndex(Number(e.target.value));setAnswer('');setFeedback('');}}>
        {readings.map((_,i)=><option key={i} value={i}>{timeLabel(i)}</option>)}</select></label>
      <T1Plot selected={index}/>
      <p>Izvorna vrijednost · <strong>{shown}</strong></p>
      <label>Moja oznaka<select aria-label="Moja oznaka očitanja T1" value={answer} onChange={e=>setAnswer(e.target.value)}><option value="">Odaberi oznaku</option>
        {kinds.map(k=><option key={k}>{k}</option>)}</select></label>
      <button type="button" disabled={!answer} onClick={record}>Priloži označeni redak zapisniku</button>
    </fieldset>
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}
