export type MicroLesson = 'U1.2' | 'U2.2';
export function isMicroLesson(id: string): id is MicroLesson {
  return id === 'U1.2' || id === 'U2.2';
}

export interface MicroWork {
  revision: 'US2-MCU.1';
  prediction: string;
  a: boolean;
  b: boolean;
  first: string;
  control: boolean;
  answer: string;
  explanation: string;
  unseenWidth: number;
  unseenPrediction: string;
  unseenRun: boolean;
}

export const emptyMicro: MicroWork = {
  revision: 'US2-MCU.1', prediction: '', a: false, b: false, first: '', control: false,
  answer: '', explanation: '', unseenWidth: 0, unseenPrediction: '', unseenRun: false,
};

export function readMicro(value: unknown): MicroWork {
  if (!value || typeof value !== 'object') throw Error('Neispravan zapis dodatnog pokusa.');
  const result = {...emptyMicro};
  const data = value as Record<string, unknown>;
  if (data.revision !== result.revision) throw Error('Nepoznata revizija dodatnog pokusa.');
  for (const key of ['a','b','control','unseenRun'] as const) {
    if (typeof data[key] !== 'boolean') throw Error('Neispravan zapis izvođenja.');
    result[key] = data[key];
  }
  for (const key of ['prediction','first','answer','explanation','unseenPrediction'] as const) {
    const field = data[key];
    if (typeof field !== 'string' || field.length > 2000) throw Error('Neispravan odgovor dodatnog pokusa.');
    result[key] = field;
  }
  const width = data.unseenWidth;
  if (typeof width !== 'number' || !Number.isInteger(width) || width < 0 || width > 60)
    throw Error('Neispravno trajanje impulsa.');
  if ((result.b && !result.a) || (result.control && !result.b) || (result.unseenRun && !width))
    throw Error('Pokus sadrži proturječne korake.');
  return {...result, unseenWidth:width};
}

export interface RawEdge { ms:number; high:boolean }
export const filterMs = 30;
export function pulse(width:number): RawEdge[] {
  return [{ms:0,high:false},{ms:100,high:true},{ms:100+width,high:false}];
}

export function buttonTrace(edges:RawEdge[]) {
  // At equal times, finish the previous stable interval before reading the new level.
  const times = [...new Set(edges.flatMap(e => [e.ms, e.ms + filterMs]))].sort((a,b) => a-b);
  const levels = new Map(edges.map(e => [e.ms,e.high]));
  let raw = false, stable = false, changeMs = 0, lastEdge = -Infinity, edgeCount = 0, stableCount = 0;
  return times.map(ms => {
    let confirmed = false, edge = false;
    if (raw !== stable && ms >= changeMs + filterMs) {
      stable = raw;
      confirmed = stable;
      if (confirmed) stableCount++;
    }
    const level = levels.get(ms);
    if (level !== undefined && raw !== level) {
      raw = level;
      changeMs = ms;
      edge = raw && ms - lastEdge >= filterMs;
      if (edge) { lastEdge = ms; edgeCount++; }
    }
    return {ms, raw, edge, edgeCount, confirmed, stable, stableCount};
  });
}

function adcRow(code:number, enabled:boolean) {
  const pwm = Math.round(255*code/4095);
  return {code, enabled, pwm, strict:enabled && code > 2457 ? pwm : 0, inclusive:enabled && code >= 2457 ? pwm : 0};
}
export const adcRows = [2456,2457,2458].map(code=>adcRow(code,true));
export const adcControl = [adcRow(2730,true),adcRow(4095,false)];

export interface MicroTable { caption:string; headers:string[]; rows:string[][] }
const textBit = (value:boolean) => value ? '1' : '0';

function pulseTable(width:number, caption:string, showB:boolean):MicroTable {
  const headers = ['t (ms)','Sirova razina','A · prihvaćen brid','A · brojač'];
  if (showB) headers.push('B · potvrđena razina','B · prihvaćen pritisak','B · brojač');
  return {caption,headers,rows:buttonTrace(pulse(width)).map(r => [
    String(r.ms),textBit(r.raw),textBit(r.edge),String(r.edgeCount),
    ...(showB ? [textBit(r.stable),textBit(r.confirmed),String(r.stableCount)] : []),
  ])};
}
function adcTable(rows:typeof adcRows,caption:string,showB:boolean):MicroTable {
  return {caption, headers:['ADC kod','Rad omogućen','Skalirani PWM','A · naredba (> 2457)',...(showB?['B · naredba (≥ 2457)']:[])],
    rows:rows.map(r=>[String(r.code),r.enabled?'da':'ne',String(r.pwm),String(r.strict),...(showB?[String(r.inclusive)]:[])])};
}

export function microTables(id:MicroLesson, w:MicroWork):MicroTable[] {
  if (id === 'U1.2') return [
    ...(w.a ? [adcTable(adcRows,'Očitavanje neposredno uz prag od 60 %',w.b)] : []),
    ...(w.control ? [adcTable(adcControl,'Neovisni slučajevi',true)] : []),
  ];
  return [
    ...(w.a ? [pulseTable(5,'Pritisak od 5 ms · filtar 30 ms',w.b)] : []),
    ...(w.control ? [pulseTable(40,'Neovisni pritisak od 40 ms · filtar 30 ms',true)] : []),
    ...(w.unseenRun && w.unseenWidth ? [pulseTable(w.unseenWidth,'Nova proba od '+w.unseenWidth+' ms · filtar 30 ms',true)] : []),
  ];
}

const exactNumber = (s:string,n:number) => s.trim() !== '' && Number(s) === n;
export function microFeedback(id:MicroLesson,w:MicroWork):string[] {
  const lines:string[] = [];
  if (w.b && w.first) {
    const first = id === 'U1.2' ? adcRows.find(r=>r.strict!==r.inclusive)!.code
      : buttonTrace(pulse(5)).find(r=>r.edgeCount!==r.stableCount)!.ms;
    lines.push(exactNumber(w.first,first) ? 'Prvi različiti redak je točno označen.' : 'Potraži najraniji redak s različitim naredbama ili brojačima.');
  }
  if (w.control && w.answer) {
    const expected = id === 'U1.2' ? adcControl[0].inclusive : buttonTrace(pulse(40)).find(r=>r.confirmed)!.ms;
    lines.push(exactNumber(w.answer,expected) ? 'Neovisna provjera potvrđuje tvoj odgovor.' : 'Ponovno usporedi predviđanje s neovisnim tragom.');
  }
  if (id === 'U2.2' && w.unseenRun && w.unseenWidth) {
    const count = buttonTrace(pulse(w.unseenWidth)).at(-1)!.stableCount;
    lines.push(exactNumber(w.unseenPrediction,count) ? 'Brojač za novo trajanje odgovara predviđanju.' : 'Predviđanje za novo trajanje razlikuje se od zabilježenoga brojača.');
  }
  return lines;
}
export function microNotes(id:MicroLesson,w:MicroWork) {
  return [id+' · dodatni pokus · '+w.revision,
    'Predviđanje za početni niz · '+(w.prediction||'—'),
    'Odabrani prvi razlaz · '+(w.first||'—')+(id==='U2.2'?' ms':' ADC'),
    (id==='U1.2'?'Predviđena naredba za 2730':'Predviđena potvrda pritiska od 40 ms (ms)')+' · '+(w.answer||'—'),
    ...(w.unseenWidth ? ['Novo trajanje · '+w.unseenWidth+' ms, predviđeni brojač B · '+(w.unseenPrediction||'—')] : []),
    'Objašnjenje pravila · '+(w.explanation||'—'),...microFeedback(id,w)];
}
