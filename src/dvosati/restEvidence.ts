import {restTrace, type Send} from './station';

export type RestUnit='Z5.1'|'Z5.2'|'Z5.4';
export const isRestStation=(id:string):id is RestUnit=>id==='Z5.1'||id==='Z5.2'||id==='Z5.4';
export type RestRow=ReturnType<typeof restTrace>[number];
function payload(id:string,o:Send){
  return {id,izvor:o.node,vrijeme_ms:o.time,temperatura_C:o.temp,vlaga_posto:o.rh};
}
export function exchange(row:RestRow){
  const {id,o,sample,status}=row;
  const errors:string[]=[];
  if(status===400 && o.kind==='send'){
    if(o.temp < -40 || o.temp > 85)errors.push('Temperatura je izvan raspona od −40 do 85 °C.');
    if(o.rh < 0 || o.rh > 100)errors.push('Vlaga je izvan raspona od 0 do 100 %.');
  }
  return {
    request:o.kind==='send'?'POST /mjerenja':'GET /mjerenja/'+id,
    body:o.kind==='send'?payload(id,o):null,
    location: status === 201 ? '/mjerenja/' + id : null,
    response:sample?payload(id,sample):{greska:status===404?'ID nije pronađen.':errors.join(' ')},
  };
}
export const restColumns=['Redni broj','Zahtjev','ID uzorka','Odgovor','Broj pohranjenih uzoraka','Location'];
export function exchangeSummary(row:RestRow,index:number){
  return [String(index+1),exchange(row).request,row.id,'HTTP '+row.status,String(row.count),exchange(row).location ?? '—'];
}
