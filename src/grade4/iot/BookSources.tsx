import {useState} from 'react';
import type {Draft} from '../drafts';
import {forLesson,canBook,defaultBook,bankModes,initialParams,type BookWork,type BookJob} from './book';
import type {RowView} from './definitions';
import {Trace} from './TrialTrace';

export function BookSources({d,change,disabled,run}:{d:Draft;change:(p:Partial<Draft>)=>void;disabled:boolean;run:(task:()=>Promise<void>)=>void}){
  const [verified,setVerified]=useState<{work:BookWork;rows:RowView[]}>(),[verifying,setVerifying]=useState(false),[error,setError]=useState('');
  if(!canBook(d.unit))return null;
  const items=forLesson(d.unit),b=d.bookWork??defaultBook(d.unit),s=items[b.selected];
  const options=['Radni prilog',...(items.some(r=>r.source==='Završni projekt')?['Projekt']:[]),
    ...(['I5.4','I13.4'].includes(d.unit)?['Atomska serija']:[]),...bankModes(d.unit)];
  function update(patch:Partial<BookWork>){change({bookWork:{...b,...patch}});}
  function select(index:number,mode:string){
    if((b.A||b.B)&&!window.confirm('Promjenom inačice započinješ novi par pokusa. Zamijeniti spremljeni par?'))return;
    update({selected:index,mode,input:JSON.stringify(initialParams(d.unit,mode,false),null,2),A:undefined,B:undefined});
  }
  function perform(slot:'A'|'B'){run(async()=>{
    const p=JSON.parse(b.input);
    if(!p||Array.isArray(p)||typeof p!=='object')throw Error('Ulaz treba biti JSON objekt sa zadanim poljima.');
    const job:BookJob={id:d.unit,mode:b.mode,params:p};
    const [{inSandbox},{default:worker}]=await Promise.all([import('../sandbox'),import('virtual:labos-grade4-runtime')]);
    const rows=await inSandbox<RowView[]>(worker,{book:job},28000);
    update({[slot]:{job,rows:rows.map(({label,input,value})=>({label,input,value}))},...(slot==='A'?{B:undefined}:{})});
  });}
  async function check(){
    setVerifying(true);setError('');
    try {
      const [{inSandbox},{default:worker}]=await Promise.all([import('../sandbox'),import('virtual:labos-grade4-runtime')]);
      const rows=await inSandbox<RowView[]>(worker,{bookProof:{id:d.unit,work:b}},28000);
      setVerified({work:b,rows});
    } catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setVerifying(false);}
  }
  return <details className="g4-panel"><summary>Inačice iz udžbenika i radne bilježnice</summary>
    <p>Za ovaj dvosat odaberi jedan zadatak. Pokreni njegove ulaze u ovom odjeljku. Ako zadatak traži promjenu programa, izvedi je u uređivaču iste vježbe. Obrazloženje upiši u zapisnik učenika.</p>
    {items.length>0&&<label>Zadatak za ovu predaju<select disabled={disabled} value={b.selected} onChange={e=>{
      const index=Number(e.target.value);select(index,items[index].source==='Završni projekt'?'Projekt':'Radni prilog');
    }}>{items.map((r,i)=><option key={i} value={i}>{r.title}</option>)}</select></label>}
    {s&&<><p>{s.a??s.title}</p>{s.b&&<p>{s.b}</p>}<p><b>Dokaz rada</b> · {s.proof}</p></>}
    <label>Ulazni skup ili ugovor<select disabled={disabled} value={b.mode} onChange={e=>select(b.selected,e.target.value)}>{options.map(name=><option key={name}>{name}</option>)}</select></label>
    {bankModes(d.unit).includes(b.mode)&&<p>Pokreni zahtjeve do odabrane oznake. Svaki novi niz kreće iz početne baze. Klijent prati ID iz odgovora na POST i ponovo otvara spremljene podatke.</p>}
    {/I(?:3|12)\./.test(d.unit)&&<p>Knjiška inačica koristi [od, do). Za usporedbu možeš postaviti [od, do]. Epoha za relativne milisekunde je 12. listopada 2028. u 08:00:00 UTC.</p>}
    {d.unit.startsWith('I')&&<p>U prilogu putanja /api/mjerenja prima uredajId i vrijeme u UTC-u. WebLab na putanji /mjerenja prima uredaj i vrijeme u milisekundama. Oba prikaza čuvaju uređaj, vrijednost, jedinicu i trenutak mjerenja.</p>}
    <div className="g4-actions">{(['A','B'] as const).map(slot=><button key={slot} disabled={disabled} onClick={()=>update({input:JSON.stringify(initialParams(d.unit,b.mode,slot==='B'),null,2)})}>Učitaj uvjete {slot}</button>)}</div>
    <label>Moji ulazni podaci · JSON<textarea className="g4-code" rows={6} disabled={disabled} maxLength={8000} value={b.input} onChange={e=>update({input:e.target.value})}/></label>
    <div className="g4-actions"><button disabled={disabled} onClick={()=>perform('A')}>Izvedi inačicu A</button><button disabled={disabled||!b.A} onClick={()=>perform('B')}>Izvedi inačicu B</button></div>
    {(['A','B'] as const).map(slot=>b[slot]&&<details key={slot} open><summary>Rezultati inačice {slot}</summary><Trace rows={b[slot]!.rows}/></details>)}
    {b.A&&b.B&&<button disabled={verifying} onClick={()=>void check()}>Ponovno provjeri ugovor i spremljene tragove</button>}
    {verified?.work===b&&<Trace rows={verified.rows}/>}
    {error&&<p role="alert">{error}</p>}
  </details>;
}
