import {usLessons,usEvidence} from './usPracticum';
import type {Draft} from './drafts';
import {isFieldLesson,recordedField,soilColumns,soilRow,touchColumns,touchRow} from './fieldLessons';
import {isNetworkLesson,networkColumns,networkRow,savedNetworkRows} from './networkLesson';
import {isVoiceLesson,savedVoiceRows,voiceColumns,voiceRow} from './voiceLesson';
import {busColumns,busRow} from './touchBus';
import {calibrationColumns,calibrationInputs,calibrationRow,initialMapping,parsePixelPair,readMapping} from './touchCalibration';
import {matchesStepInputs} from './experiments';

export function calibrationCaptureState(d: Draft) {
  const points = calibrationInputs(d.path);
  const predictions = !!parsePixelPair(d.inputs.prediction1) && !!parsePixelPair(d.inputs.prediction2);
  const complete = matchesStepInputs(d.frames, points);
  const initial = d.source === initialMapping;
  const trial = d.experiments?.A;
  const savedA = trial?.kind === 'koraci' && trial.source === initialMapping &&
    matchesStepInputs(recordedField(d, 'A'), points) && predictions;
  const canSaveA = predictions && complete && initial;
  const canSaveB = savedA && complete && !initial && !!readMapping(d.source);
  let hint = '';
  if (!predictions) hint = 'Upiši predviđeni položaj za K1 i K2 kao dva para koordinata x, y.';
  else if (!savedA && !initial) hint = 'Za pokus A vrati početno preslikavanje i ponovi svih pet dodira.';
  else if (!savedA && !complete) hint = 'Za pokus A izvedi svih pet dodira s početnim preslikavanjem.';
  else if (!savedA) hint = 'Zabilježi pokus A prije promjene preslikavanja.';
  else if (initial) hint = 'Za pokus B promijeni preslikavanje i ponovi istih pet dodira.';
  else if (!complete) hint = 'Izvedi svih pet dodira s odabranim preslikavanjem za pokus B.';
  return {A: canSaveA, B: canSaveB, hint};
}

export function lessonEvidence(id:string){
  if (id === 'Z1.4') return {
    columns: calibrationColumns, row: calibrationRow, read: recordedField,
    keys: ['fieldA', 'fieldB'] as const, label: 'kalibracija dodira', caption: 'Cilj, očitanje i odstupanje',
  };
  if(id==='Z1.3')return {columns:busColumns,row:busRow,read:recordedField,keys:['fieldA','fieldB'] as const,label:'sonda i shema CS',caption:'Trag sabirnice'};
  if(usLessons[id])return usEvidence(id);
  if(isVoiceLesson(id))return {columns:voiceColumns,row:voiceRow,read:savedVoiceRows,keys:['voiceA','voiceB'] as const,label:'naredbe i rasvjeta',caption:'Naredbe'};
  if(isNetworkLesson(id))return {columns:networkColumns,row:networkRow,read:savedNetworkRows,keys:['networkA','networkB'] as const,label:'isporuka paketa',caption:'Isporuka'};
  if(isFieldLesson(id)){
    const touch=id.startsWith('Z1');
    return {columns:touch?touchColumns:soilColumns,row:touch?touchRow:soilRow,read:recordedField,keys:['fieldA','fieldB'] as const,
      label:touch?'dodiri i relej':'vlaga, alarm i prijenos',caption:touch?'Dodiri':'Mjerenja'};
  }
}
export function sketchText(d:Draft){
  return d.unit==='Z1.2' && d.sketchRight!==undefined?'Skica učenika · x od 70 do '+d.sketchRight+', y od 65 do 165.':'';
}
