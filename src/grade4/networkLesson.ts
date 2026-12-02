import type {Draft} from './drafts';
import {matchesStepInputs} from './experiments';
import {scenarios,type Frame,type Inputs,type Scenario} from './scenarios';

export const isNetworkLesson=(id:string)=>id==='Z4.1'||id==='Z4.2';
const source = `// Isti čvor u svakom pokušaju šalje isti paket. Profil sadrži doseg u m i energiju pokušaja u mJ.
function korak(u, s) {
  const profili = { "Wi-Fi": [80, 18], BLE: [15, 2], "NB-IoT": [2000, 9] };
  const [domet, energija] = profili[u.veza];
  const prepreke = [];
  if (u.metri > domet) prepreke.push("izvan dosega");
  if (u.veza === "BLE" && !u.pristupnik) prepreke.push("nema BLE pristupnika");
  if (!u.mreza) prepreke.push("mreža nedostupna");
  return { paket: "T1 · 24 °C", veza: u.veza, domet_m: domet, energija_mJ: energija,
    put: u.veza === "BLE" ? "čvor → pristupnik → HTTP" : "čvor → mreža → HTTP",
    isporuka: prepreke.length === 0, razlog: prepreke.join(", ") || "uvjeti zadovoljeni" };
}`;
export function networkScenario(id:string):Scenario {
  const nearOnly=id==='Z4.1';
  const samples=(nearOnly?[10]:[10,120]).flatMap(metri=>['Wi-Fi','BLE','NB-IoT'].map(veza=>({
    veza,metri,pristupnik:true,mreza:true
  })));
  const probes:Scenario['probes']=[
    ['Wi-Fi na 10 m isporučuje paket',0,'isporuka',true],
    ['BLE na 10 m uz pristupnik isporučuje paket',1,'isporuka',true],
    ['NB-IoT na 10 m isporučuje paket',2,'isporuka',true],
  ];
  if(!nearOnly)probes.push(['Wi-Fi na 120 m je izvan dosega',3,'isporuka',false],
    ['BLE na 120 m je izvan dosega',4,'isporuka',false],['NB-IoT na 120 m isporučuje paket',5,'isporuka',true]);
  const controls=scenarios.Z4.controls.map(c=>c.key==='metri'?{...c,initial:10}:c);
  return {...scenarios.Z4,controls,source,samples,probes};
}
export function networkReplay(id:string,original:Inputs[],settings:Inputs){
  if(id==='Z4.1' && (typeof settings.metri!=='number'||!Number.isFinite(settings.metri)||settings.metri<0))
    throw Error('Upiši udaljenost u metrima, nula ili više.');
  return original.map(input=>id==='Z4.1'?{...input,metri:settings.metri}:{...input,pristupnik:settings.pristupnik});
}
export const networkColumns=['Vrijeme (ms)','Veza i udaljenost','BLE pristupnik / mreža','Paket','Isporuka','Razlog prema programu','Energija pokušaja (mJ)'];
export function networkRow({input,output}:Frame):string[]{
  const gateway=input.pristupnik?'uključen':'isključen',network=input.mreza?'dostupna':'nedostupna';
  return [String(input.vrijeme),input.veza+' · '+input.metri+' m',(input.veza==='BLE'?gateway:'ne koristi se')+' / '+network,
    String(output.paket??'—'),output.isporuka===true?'Isporučen':output.isporuka===false?'Nije isporučen':'Nema odluke',
    String(output.razlog??'—'),String(output.energija_mJ??'—')];
}
export function savedNetworkRows(d:Draft,slot:'A'|'B'){
  const trial=d.experiments?.[slot],frames=(slot==='A'?d.networkA:d.networkB)??[];
  return trial?.kind==='koraci' && matchesStepInputs(frames,trial.inputs)?frames:[];
}
