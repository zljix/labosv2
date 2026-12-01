import type {Project} from '../project/model';
export function startCorrection(p:Project) {
  const name=p.language==='micropython'?'ventil.py':'ventil.h';
  p.files[name]=p.files[name].replace('return t + pomak','return t');
}
