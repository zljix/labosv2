// Deliberately limited digital import. No silent approximation of standalone PLC semantics.
import { compile, newRung, type Contact, type Rung } from '../legacy/r4/program';
import { graphFor } from '../profiles/basic-r5-exercises';
import { parseR5Project, type R5ExerciseId, type R5Project } from './versioned-project';
import { validateR5Wires } from '../profiles/r5';

function record(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Nevaljan PLC700-program.');
  return value as Record<string,unknown>;
}
function tag(value:unknown):string{
  if(typeof value!=='string')throw Error('Nevaljana adresa.');
  const m=/^%([IQM])(\d+)\.([0-7])$/i.exec(value);
  if(!m)throw Error('Nepodržana adresa '+value+'.');
  const bank=Number(m[2]),bit=Number(m[3]),kind=m[1].toUpperCase();
  if(kind==='I'&&bank===0)return 'I'+(bit+1);
  if(kind==='Q'&&bank===0&&bit<4)return 'Q'+(bit+1);
  if(kind==='M'&&bank<2)return 'M'+(bank*8+bit+1);
  throw Error('Adresa '+value+' nije dio podržanog digitalnog profila Labosa.');
}
type Groups=Contact[][];
function bounded(groups:Groups):Groups{
  if(groups.length>24||groups.some(g=>g.length>12))throw Error('Izraz je prevelik za siguran LAD uvoz.');
  return groups;
}
function expression(raw:unknown,earlierQ:Set<string>,negated=false,depth=0,budget={left:512}):Groups{
  if(depth>32||--budget.left<0)throw Error('Previše složen izraz.');
  const e=record(raw);
  if(e.op==='bit'){
    const a=tag(e.addr);
    // Standalone evaluates earlier output assignments in the same scan; Labos
    // output contacts read the previous scan. Refuse programs that depend on this difference.
    if(earlierQ.has(a))throw Error('Program čita ranije upisani izlaz '+a+' u istom ciklusu.');
    return [[{tag:a,negated}]];
  }
  if(!Array.isArray(e.args))throw Error('Nevaljan izraz PLC programa.');
  if(e.op==='not'&&e.args.length===1)return expression(e.args[0],earlierQ,!negated,depth+1,budget);
  if((e.op!=='and'&&e.op!=='or')||e.args.length<2||e.args.length>12)
    throw Error('Nepodržana logička funkcija.');
  const and=(e.op==='and')!==negated;
  const terms=e.args.map(x=>expression(x,earlierQ,negated,depth+1,budget));
  if(and)return bounded(terms.flat());
  let result=terms[0];
  for(const term of terms.slice(1)){
    if(result.length*term.length>24)throw Error('Izraz je prevelik za LAD.');
    result=bounded(result.flatMap(a=>term.map(b=>[...a,...b])));
  }
  return result;
}
export function importStandaloneR5(raw:unknown,exercise:R5ExerciseId):R5Project{
  const p=record(raw);
  if(p.format!=='PLC700-program'||p.version!==1||(p.language!=='LAD'&&p.language!=='FBD'))
    throw Error('Odaberi PLC700-program verzije 1.');
  const program=record(p.program);
  if(!Array.isArray(program.networks)||!program.networks.length||program.networks.length>48)
    throw Error('Projekt treba 1–48 mreža.');
  const earlierQ=new Set<string>(),targets=new Set<string>();
  const lad:Rung[]=program.networks.map((raw,i)=>{
    const n=record(raw),target=tag(n.target);
    if(n.coil!=='coil')throw Error('SET/RESET zavojnice zasad nisu podržane pri uvozu.');
    if(targets.has(target))throw Error('Ponovljeni upis iste zavojnice nije podržan.');
    if(!/^([QM])\d+$/.test(target))throw Error('Odredište mora biti izlaz ili memorijski bit.');
    const rung={...newRung('r'+(i+1)),target,groups:expression(n.expr,earlierQ)};
    if(n.fn!==null&&n.fn!==undefined){
      const f=record(n.fn);
      if(f.type!=='TON'&&f.type!=='TOF'&&f.type!=='CTU')
        throw Error('Funkcija '+String(f.type)+' nije podržana pri digitalnom uvozu.');
      if(typeof f.value!=='number'||!Number.isSafeInteger(f.value))throw Error('Nevaljan parametar funkcije.');
      rung.action=f.type;rung.preset=f.value;
      if(f.type==='CTU'){
        const reset=record(f.reset),rt=tag(reset.addr);
        if(earlierQ.has(rt)||typeof reset.neg!=='boolean')throw Error('Nevaljan CTU reset.');
        rung.reset={tag:rt,negated:reset.neg};
      }
    }
    targets.add(target);if(target.startsWith('Q'))earlierQ.add(target);
    return rung;
  });
  const result=parseR5Project({format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,
    engineVersion:'2.0.0',scanMs:100,exercise,language:p.language,wires:validateR5Wires(p.wiring),
    program:{lad,fbd:graphFor(lad)},prediction:{output:'',lamp:'',terminal:''},events:[]});
  compile(result.program,result.language);
  // No imported notebook/grade/trace counts as a Labos submission. The pupil
  // must run experiments again at the Labos 100 ms scan profile.
  return result;
}
export function readStandaloneR5(text:string,exercise:R5ExerciseId):R5Project{
  if(new TextEncoder().encode(text).length>512*1024)throw Error('Najveća veličina projekta je 512 KiB.');
  return importStandaloneR5(JSON.parse(text),exercise);
}
