import {lightRun,type StationWork} from './station';
export function lightComparison(work:StationWork){
 return work.ops.flatMap(o=>{
   if(o.kind!=='light')return [];
   const r=lightRun(o);
   return [[String(o.width),String(o.interval),String(o.predicted),String(r.switches),r.delay===null?'bez odziva':String(r.delay)]];
 });
}
export const lightHeaders=['Poluširina (lx)','Razmak uzoraka (ms)','Predviđeni broj preklapanja','Opaženi broj preklapanja','Kašnjenje (ms)'];
export function LightComparison({work}:{work:StationWork}){
 const rows=lightComparison(work);
 if(!rows.length)return null;
 return <div className="g4-scroll"><table><caption>Usporedba spremljenih nizova rasvjete</caption>
 <thead><tr>{lightHeaders.map(x=><th key={x} scope="col">{x}</th>)}</tr></thead>
 <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>;
}
