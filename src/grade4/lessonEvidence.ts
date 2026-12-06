import {usLessons,usEvidence} from './usPracticum';
import type {Draft} from './drafts';
import {isFieldLesson,recordedField,soilColumns,soilRow,touchColumns,touchRow} from './fieldLessons';
import {isNetworkLesson,networkColumns,networkRow,savedNetworkRows} from './networkLesson';
import {isVoiceLesson,savedVoiceRows,voiceColumns,voiceRow} from './voiceLesson';
import {busColumns,busRow} from './touchBus';
export function lessonEvidence(id:string){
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
