import type {RowView} from './definitions';

export function Trace({rows}:{rows:RowView[]}) {
  return <div className="g4-scroll"><table><caption>Trag izvođenja</caption><thead><tr><th>Redak</th><th>Događaj</th><th>Ulaz</th><th>Rezultat</th></tr></thead><tbody>
    {rows.map((r,i)=><tr key={i}><td>{i+1}</td><th scope="row">{r.label}</th><td>{r.input}</td><td>{r.value}</td></tr>)}</tbody></table></div>;
}
