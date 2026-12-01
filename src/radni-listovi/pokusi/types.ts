import type {SimulationFrame} from '../../circuit/compile';
import type {LiveInput} from '../../circuit/model';
export type Stimulus=LiveInput&{component:string};
export type Sample={passed:boolean;detail:string};
export type Trial={
  duration:number;
  stages:{label:string;inputs:Stimulus[]}[];
  observe:(frame:SimulationFrame)=>void;
  finish:(phase:number,lines:string[])=>Sample;
  scores:(samples:Sample[])=>boolean[];
};
export const all=(samples:Sample[],...indices:number[])=>indices.every(i=>samples[i]?.passed);
