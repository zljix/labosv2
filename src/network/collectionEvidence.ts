const observations = {
  'V2.S': [
    ['Naredba', 'cmd_id', 'Ishod i razlog', 'Cilj nakon ACK-a'],
    ['OPEN', '', '', ''], ['Ponovljeni OPEN', '', '', ''], ['Zakašnjela naredba', '', '', ''],
  ],
  'V2.4': [
    ['Trenutak pri 29 °C', 'Broj uzorka', 'Način i cilj', 'LED21'],
    ['Nakon potvrđenog CLOSE', '', '', ''], ['Nakon isteka nadzora', '', '', ''], ['Nakon obnove', '', '', ''],
  ],
  'V2.5': [
    ['Ulaz senzora', 'Broj uzorka', 'Stanje alarma', 'LED47'],
    ...['28 °C','29,9 °C','30 °C','29 °C','28 °C','Ponovno 30 °C','Pogreška','Oporavak 29 °C · prvi uzorak','Oporavak 29 °C · drugi uzorak'].map(label=>[label,'','','']),
  ],
  'V2.6': [
    ['Događaj', 'Broj uzorka', 'Način i cilj', 'cmd_id zadnje potvrde'],
    ...['Početni uzorak','Sljedeći uzorak','Potvrđen CLOSE pri 29 °C','Prekid nadzora','Obnovljeni nadzor','Nova ručna naredba'].map(label=>[label,'','','']),
  ],
  'V4.4': [
    ['Događaj pri odgodi 3 s', 'Vrijeme na pločici', 'Zapis iz prometa'],
    ['Početak zahtjeva','',''],['Novo završeno mjerenje','',''],['Odgovor','',''],
  ],
  'V4.5': [
    ['Izvor i događaj', 'Cilj i LED21', 'Alarm i LED47', 'Broj uzorka'],
    ...['SIM · 26 °C','SIM · 27 °C','SIM · 30 °C nakon CLOSE','SIM · 30 °C nakon AUTO','SIM · pogreška','SIM · 29 °C','SIM · 28 °C','DS18B20 · prvo mjerenje','DS18B20 · sljedeće mjerenje'].map(label=>[label,'','','']),
  ],
};
export type EvidenceExercise=keyof typeof observations;
export function hasNetworkEvidence(id:string):id is EvidenceExercise {
  return Object.hasOwn(observations,id);
}
export function evidenceRows(id:EvidenceExercise){return observations[id];}
export function evidenceInstructions(id:EvidenceExercise){
  const button=id.startsWith('V2.')?'Spremi MQTT pokus':'Spremi pokus';
  return 'Provedi oba dijela u istom pokretanju kako bi zapis sačuvao slijed događaja. Nakon posljednjeg opažanja odaberi „'+button+'”, zatim „Kopiraj za Word”. Zalijepi isječak uz svoju tablicu i obrazloži zaključak.';
}
