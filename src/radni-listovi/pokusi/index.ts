import type {SimulationConfig} from '../../circuit/compile';
import {pressureTrial,segmentTrial,partialTrial} from './screens';
import {climateTrial} from './sensors';
import {encoderTrial,infraredTrial} from './controls';
import type {Trial,Sample} from './types';
import {optionalCriteria} from './rubrics';
export type {Sample,Trial};
export function optionalTrial(code:string,c:SimulationConfig,seed=0):Trial|undefined{
  const panel=(kind:string)=>c.spiDevices.some(d=>d.kind===kind);
  const i2c=(kind:string)=>c.i2cDevices.some(d=>d.kind===kind);
  switch(code){
    case 'OP-01':return panel('ili9341')?partialTrial(c):undefined;
    case 'OP-02':return panel('ili9341')&&panel('bmp280_spi')?pressureTrial(c,true,seed):undefined;
    case 'OP-03':case 'OP-04':return c.tmDisplays.length===1?segmentTrial(c,code==='OP-04'):undefined;
    case 'OP-05':return c.irReceivers.length===1&&c.irRemotes.length===1?infraredTrial(c,seed):undefined;
    case 'OP-06':return c.encoders.length===1&&c.leds.length===1?encoderTrial(c):undefined;
    case 'OP-07':return c.oneWireDevices.length===1?climateTrial(c,true,seed):undefined;
    case 'OP-08':return c.timedSensors.length===2&&new Set(c.timedSensors.map(d=>d.kind)).size===2?climateTrial(c,false,seed):undefined;
    case 'OP-09':return i2c('lcd1602')&&i2c('bmp280')?pressureTrial(c,false,seed):undefined;
  }
}
export interface TrialLog{rows:string[];points:number;done:boolean}
export function logFor(code:string,trial:Trial,samples:Sample[]):TrialLog{
  const outcomes=trial.scores(samples),criteria=optionalCriteria[code];
  return {done:samples.length===trial.stages.length,points:criteria.reduce((n,c,i)=>n+(outcomes[i]?c.maxPoints:0),0),
    rows:[...samples.map((s,i)=>trial.stages[i].label+' · '+s.detail),
      ...criteria.map((c,i)=>(outcomes[i]?c.maxPoints:0)+'/'+c.maxPoints+' · '+c.description)]};
}
