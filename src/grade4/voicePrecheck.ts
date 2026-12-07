export type VoiceWire = '' | 'Ulaz prikaza' | 'Ulaz upravljača';
type Wires = {display: VoiceWire; touch: VoiceWire};
export type VoicePrecheck = Wires & {touches: Wires[]; t1Notes: string; interpretation?: string};
export const initialPrecheck = (): VoicePrecheck => ({display:'',touch:'',touches:[],t1Notes:''});
export const touchPoints = [[160,90],[120,150]] as const;
export const wireChoices = ['', 'Ulaz prikaza', 'Ulaz upravljača'] as const;
export const touchHeadings = ['Dodir (x, y)', 'Slika', 'Primljene koordinate', 'Naredba', 'Opažene lampe (Ploča, Klupe)'];

function wires(value: unknown): Wires {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Neispravan zapis spoja sučelja.');
  const {display,touch}=value as Wires;
  if (!wireChoices.includes(display) || !wireChoices.includes(touch)) throw Error('Nepoznat virtualni priključak.');
  return {display,touch};
}
export function readVoicePrecheck(value: unknown): VoicePrecheck {
  const links=wires(value);
  const {touches,t1Notes,interpretation}=value as VoicePrecheck;
  if (!Array.isArray(touches) || touches.length>touchPoints.length || typeof t1Notes!=='string' || t1Notes.length>2500)
    throw Error('Neispravni podaci predprovjere za Z3.5.');
  if (interpretation !== undefined && (typeof interpretation !== 'string' || interpretation.length > 1000))
    throw Error('Neispravno tumačenje očitanja T1.');
  return {...links,touches:touches.map(wires),t1Notes,...(interpretation === undefined ? {} : {interpretation})};
}
export function precheckRows(work: VoicePrecheck) {
  const levels=[0,0];
  return work.touches.map((links,i)=>{
    const [x,y]=touchPoints[i], xy='('+x+', '+y+')';
    const column = x>=40 && x<160 ? 0 : x>=160 && x<280 ? 1 : undefined;
    const power = y>=70 && y<150 ? 1 : y>=160 && y<220 ? 0 : undefined;
    const received = links.touch==='Ulaz upravljača';
    let command = received ? 'Razmak između tipki' : 'Nema naredbe';
    if (received && column!==undefined && power!==undefined) {
      levels[column]=power;
      command=['Ploča', 'Klupe'][column]+' · '+(power?'uključi':'isključi');
    }
    return [xy,links.display==='Ulaz prikaza'?'prisutna':'bez slike',received?xy:'—',command,levels.join(', ')];
  });
}

// Keep one annotation per observed time. A repeated observation replaces the old label.
export function latestT1Observations(notes: string) {
  const times = new Map<string,string>();
  for (const row of notes.split('\n')) {
    const time = /^T1 · (08:\d\d) · /.exec(row)?.[1];
    if (time) times.set(time,row);
  }
  return [...times.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row).join('\n');
}
