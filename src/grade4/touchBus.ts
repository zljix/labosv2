import { ILI9341 } from '../../public/ili9341.mjs';
import { XPT2046 } from '../../public/xpt2046.mjs';
import { sampleEvents, timelineInputs, compareTimeline } from './virtualTimeline';
import type { Inputs, Frame } from './scenarios';
import type { PathId } from './catalog';
import type { Experiments } from './experiments';

// The submitted connection list is also the input to each replay.
export const wiring = (pin: number) => 'SCLK → TFT.SCK, TOUCH.CLK\nMOSI → TFT.SDI, TOUCH.DIN\nMISO ← TOUCH.DOUT\nGPIO5 → TFT.CS\nGPIO' + pin + ' → TOUCH.CS';
export const busDefaults = { prediction: '', pair: '', firstMs: '' };
export function touchInputs(path: PathId) {
  const targets = path === 'iot2' ? [[32,48],[120,160],[208,272]] : [[45,80],[130,200],[220,300]];
  return timelineInputs({}, sampleEvents(1000,1000,4,i => ({
    action: i === 0 ? 'simbol' : 'dodir', x: i ? targets[i-1][0] : 0, y: i ? targets[i-1][1] : 0
  })));
}
function raw(touch: XPT2046, command: number) {
  touch.begin();
  touch.byte(command);
  const value = (touch.byte(0) << 5) | (touch.byte(0) >> 3);
  touch.end();
  return value;
}
export function runTouchBus(source: string, inputs: Inputs[]): Frame[] {
  if (source !== wiring(4) && source !== wiring(6)) throw Error('Nevaljana shema sabirnice.');
  let clock = 0;
  const display = new ILI9341(() => clock);
  const touch = new XPT2046({});
  return inputs.map(input => {
    clock = Number(input.vrijeme);
    const draw = input.action === 'simbol';
    if (draw) {
      display.command(0x11);
      clock += 120;
      display.command(0x29);
      display.command(0x36); display.data(0x48);
      display.command(0x3a); display.data(0x55);
      // A three-by-three plus sign at the origin, in RGB565.
      for (const command of [0x2a,0x2b]) {
        display.command(command);
        for (const byte of [0,0,0,2]) display.data(byte);
      }
      display.command(0x2c);
      for (const white of [false,true,false,true,true,true,false,true,false]) {
        display.data(white ? 255 : 0); display.data(white ? 255 : 0);
      }
    }
    const selected = !draw && source === wiring(6);
    touch.input({touchDown: !draw, touchX:input.x, touchY:input.y});
    const symbol = display.on && !display.sleep && [1,240,241,242,481].every(i => display.ram[i] === 65535);
    return {input, output:{cs:draw?'ILI9341':selected?'XPT2046':'nijedan',symbol,
      rawX:selected ? raw(touch,0xd0) : null, rawY:selected ? raw(touch,0x90) : null}};
  });
}
export const busColumns = ['Vrijeme (ms)','Pobuda','Odabran sklop','Simbol','Sirovi X, Y'];
export const busRow = ({input,output}:Frame) => [String(input.vrijeme),input.action==='simbol'?'Iscrtaj +':input.x+', '+input.y,
  String(output.cs),output.symbol?'+':'—',output.rawX===null?'nema para':output.rawX+', '+output.rawY];

export function assessBus(path:PathId, source:string, pair:Experiments, answers:Inputs) {
  const inputs=touchInputs(path);
  const replay=(slot:'A'|'B', pin:number) => {
    const e=pair[slot];
    if(e?.kind!=='koraci' || e.source!==wiring(pin) || e.inputs.length!==inputs.length ||
      !inputs.every((u,i)=>Object.keys(u).length===Object.keys(e.inputs[i]).length && Object.keys(u).every(k=>u[k]===e.inputs[i][k]))) return [];
    return runTouchBus(e.source,e.inputs);
  };
  const a=replay('A',4), b=replay('B',6);
  const corrected=!!a.length && !!b.length;
  const final=!!b.length && source===wiring(6);
  const differences=corrected?compareTimeline(a,b,['rawX']):[];
  const extra=final?runTouchBus(source,[inputs[0],{...inputs[1],x:239,y:319}]):[];
  const pass=[!!a.length && ['stiže','izostaje'].includes(String(answers.prediction)),!!a.length,
    final && new Set(b.slice(1).map(f=>f.output.rawX+','+f.output.rawY)).size===3 && extra[1].output.rawX===3900 && extra[1].output.rawY===3850,
    corrected && final && [...a,...b,...extra].every(f=>f.output.symbol),corrected,final,
    corrected && String(answers.pair).trim().replace(/\s/g,'')===b[1].output.rawX+','+b[1].output.rawY,
    corrected && String(differences.find(d=>d.changed)?.atMs)===answers.firstMs];
  return pass.map(ok=>({pass:ok,explanation:ok?'Potvrđeno ponovljenim pokusom.':'Provjeri spremljenu shemu, dodire i odabrani dokaz.'}));
}
