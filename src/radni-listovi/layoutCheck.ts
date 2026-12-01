import {litPixel} from './frameCheck';
import type {SimulationFrame} from '../circuit/compile';

// Glyphs rendered by the starter's u8g2_font_6x10_tf. Coordinates use
// U8g2's baseline; its seven inked rows end one pixel above that baseline.
const lab=['#.......#...####..', '#......#.#...#..#.', '#.....#...#..#..#.', '#.....#...#..###..', '#.....#####..#..#.', '#.....#...#..#..#.', '#####.#...#.####..'];
const bus=['####..#...#..###..', '.#..#.#...#.#...#.', '.#..#.#...#.#.....', '.###..#...#..###..', '.#..#.#...#.....#.', '.#..#.#...#.#...#.', '####...###...###..'];
export const layoutCriteria=[
  {id:'kutovi',description:'Četiri kutna piksela označuju granice 128 × 64.',maxPoints:2},
  {id:'preklapanje',description:'Slika A prikazuje LAB i BUS na istoj osnovnoj crti.',maxPoints:4},
  {id:'ispravak',description:'Nakon slike A, LAB ostaje na mjestu, a BUS je u zasebnom retku.',maxPoints:4},
];
export interface LayoutEvidence {corners?:boolean;a?:{timeMs:number;bytes:number[]};b?:{timeMs:number;bytes:number[]}}
export function layoutScores(e:LayoutEvidence){return [!!e.corners,!!e.a,!!e.b];}
export function layoutRows(e:LayoutEvidence){
  return [e.corners?'Kutovi (0,0), (127,0), (0,63), (127,63) su označeni.':'Četiri kutne oznake još nisu potvrđene.',
    ...[e.a,e.b].flatMap((f,i)=>f?[(i?'B · LAB (8,20), BUS (14,40)':'A · LAB (8,20), BUS (14,20)')+' · '+Math.round(f.timeMs)+' ms']:[])];
}
function matches(bytes:number[],secondBaseline:number){
  for(let y=10;y<=41;y++)for(let x=6;x<34;x++){
    const expected=lab[y-13]?.[x-8]==='#'||bus[y-(secondBaseline-7)]?.[x-14]==='#';
    if(litPixel(bytes,x,y)!==expected)return false;
  }
  return true;
}
export function trackLayout(id:string){
  const evidence:LayoutEvidence={};let since:number|undefined, cornerSince:number|undefined;
  return {evidence,observe(frame:SimulationFrame){
    const d=frame.displays?.[id];
    if(evidence.b||frame.timeMs>5000)return false;
    if(!d?.powered||!d.on||d.height!==64||d.bytes.length!==1024){since=cornerSince=undefined;return false;}
    const corners=[[0,0],[127,0],[0,63],[127,63]].every(([x,y])=>litPixel(d.bytes,x,y));
    let changed=false;
    if(!corners)cornerSince=undefined;
    else {cornerSince??=frame.timeMs;if(!evidence.corners&&frame.timeMs-cornerSince>=100){evidence.corners=true;changed=true;}}
    if(!matches(d.bytes,evidence.a?40:20)){since=undefined;return changed;}
    since??=frame.timeMs;
    if(frame.timeMs-since<100)return changed;
    evidence[evidence.a?'b':'a']={timeMs:frame.timeMs,bytes:Array.from(d.bytes)};
    since=undefined;return true;
  }};
}
