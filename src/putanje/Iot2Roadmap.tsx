import {appAsset} from '../platform/assets';
import {forLesson} from '../grade4/iot/book';
import {fourthUrl,type FourthLesson} from './plan';
const components=[
  ['Korisnička sučelja',15,'Z3.5','Učionica za projekciju','Z2.5'],
  ['Komunikacijski protokoli',15,'Z6.4','Jagode u 14 sati','Z4.3'],
  ['Objektno-relacijsko mapiranje',18,'I5.3','Gredica pod tunelom','I4.3'],
  ['Osnove izrade web API-ja',18,'I9.3','Dva broja 36','I7.5'],
  ['Pristup bazi iz web API-ja',18,'I14.3','Jutarnji alarm','I14.3'],
] as const;
export function Iot2Roadmap({available}:{available:FourthLesson[]}) {
  let beginning=0;
  return <details className="us2-roadmap"><summary>Cjeline, završni projekti i izvorni zadaci IoT 2</summary>
    <p>{available.length} dvosata po 90 minuta čini {available.length*2} nastavnih sati praktičnog rada. Uz njih GIK predviđa 56 sati vođenog učenja i 101 sat samostalnih aktivnosti.</p>
    {components.map(([title,count,project,name,pilot])=>{
      const rows=available.slice(beginning,beginning+count);beginning+=count;
      const anchor=rows.find(r=>r.id===project);
      return <details className="us2-roadmap-unit" key={project}><summary>{title} · {rows.length} dvosata</summary>
        {anchor&&<p>Završni projekt · <a href={fourthUrl('iot2',anchor)}>{name} ({project})</a></p>}
        <p><a href={appAsset('pilot.html?dvosat='+encodeURIComponent('iot2/'+pilot))}>Zabilježi trajanje u razredu · {pilot}</a></p>
        <ol>{rows.map(r=><li value={r.iot2} key={r.id}><a href={fourthUrl('iot2',r)}>{r.id} · {r.title}</a> · {r.outcomes}
          {forLesson(r.id).length>0&&<details><summary>Izvori i dokazi ({forLesson(r.id).length})</summary><ul>{forLesson(r.id).map((s,i)=><li key={i}>{s.source} · poglavlje {s.chapter} · {s.tag} · {s.title}. {s.proof}</li>)}</ul></details>}</li>)}</ol>
      </details>;
    })}
  </details>;
}
