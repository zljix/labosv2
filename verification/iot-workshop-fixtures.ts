import {isEmbeddedTrial,embeddedTrial} from '../src/grade4/iot/embeddedTrials';
import {build} from 'esbuild';
import {runInNewContext} from 'node:vm';
import type {WorkshopId} from '../src/grade4/iot/definitions';
import type {Replay} from '../src/grade4/iot/work';
import type {Execute} from '../src/grade4/iot/database';
import {runShared} from '../src/grade4/iot/shared';
import {runData} from '../src/grade4/iot/dataTrials';

export const answers:Record<WorkshopId,string>={
  'U1.3':'Referenca svakog kanala',
  'U1.4':'Korak do 32',
  'U2.3':'Jedna odluka na otpuštanju',
  'U3.3':'Kontakt i rok od 500 ms',
  'U3.4':'Obnovi nakon novog dolaska',
  'U5.3':'Uloga u smjeni',
  'U6.4':'Provjeri vezu i ulogu',
  'U6.5':'ID, razlog i promjena stanja',
  'U7.2':'Uz radnu plohu',
  'U7.3':'Uzorkovanje 100 ms',
  'U8.4':'Zaklonjen senzor',
  'U8.5':'Rok od posljednjeg impulsa',
  'U8.7':'Ponovno izračunaj AUTO',
  'U9.4':'Odgoda 10 s',
  'U9.5':'Pragovi 180 i 230 lx',
  'U9.6':'Profil prodavaonice',
  'PLC11':'Prekid povrata H1',
  'PLC13':'Potvrdi prisutnost 300 ms',
  'PLC14':'Neutralni ciklus',
  'PLC15':'FBD s prvenstvom STOP',
  'Z1.5':'Otpuštanje u početnoj zoni','Z2.4':'Oduzmi izmjereni pomak','Z2.5':'Udio vremena',
  'Z3.3':'0.80','Z3.4':'Potvrdi očitanjem senzora','Z4.3':'NB-IoT','Z5.5':'Isti čvor i oznaka uzorka',
  'Z5.6':'GET uz If-None-Match','Z6.5':'Medijan',
  'I2.4':'await uredaji.update(ulaz.id,{aktivan:false});',
  'I3.5':'return svi.filter(r=>r.vrijeme>zadnji.vrijeme || r.vrijeme===zadnji.vrijeme && r.id>zadnji.id).slice(0,2);',
  'I4.3':'for (const [id,zona] of ulaz.karta) await uredaji.update(id,{zona});',
  'I5.4':'await baza.transaction(ispravci);','I6.3':'return "radno";','I7.5':'return poslano===aktualno;',
  'I8.5':'return sredina.status===201 && granica.status===201 && typeof sredina.tijelo.vrijednost==="number";',
  'I9.4':'return jedinica==="hPa"?vrijednost:jedinica==="Pa"?vrijednost/100:null;',
  'I9.5':'return {id:redak.id,vrijednost:verzija===1?redak.vrijednost:{broj:redak.vrijednost,jedinica:redak.jedinica}};',
  'I10.3':'return ["spremi","potvrdi"];','I11.4':'return new Date(ms).toISOString();',
  'I12.4':'return retci.filter(r=>granica===null||r.id<=granica);',
  'I13.4':'for(const [i,s] of paket.entries())ishodi.push(await obradi(i,s));',
  'I14.3':'return {program,shema,pocetak,zahtjevi};',
};
export const worker=build({entryPoints:['src/grade4/web-engine.js'],bundle:true,format:'iife',globalName:'engine',platform:'browser',write:false,external:['fs','path','crypto'],define:{'process.env.NODE_ENV':'"production"'}})
.then(b=>runInNewContext(b.outputFiles[0].text+'\nengine.executeWeb',{URL,Uint8Array,TextEncoder,TextDecoder,console,setTimeout,clearTimeout,performance,crypto:globalThis.crypto}) as Execute);
export const replay:Replay=async(id,s,n)=>isEmbeddedTrial(id)?embeddedTrial(id,s,n):id.startsWith('Z')?runShared(id,s,n):runData(id,s,n,await worker);
