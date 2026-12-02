import type {Frame} from './scenarios';

export function ResultTable({frames,caption,columns,row}:{
  frames:Frame[];caption:string;columns:string[];row:(frame:Frame)=>string[];
}){
  return <div className="g4-scroll" tabIndex={0} role="region" aria-label={caption}><table><caption>{caption}</caption>
    <thead><tr>{columns.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{frames.map((frame,i)=><tr key={i}>{row(frame).map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}
