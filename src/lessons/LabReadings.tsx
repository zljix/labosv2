const names = ['LM35','DS18B20','DHT11','DHT22','AHT10'];
export function lastSensorRow(output:string) {
  const lines = output.split('\n').slice(0,-1);
  for (let i=lines.length-1;i>=0;i--) {
    const line=lines[i].trim();
    const fields=/^UZ[;\s]/.test(line)?line.replace(/^UZ[;\s]+/,'').split(/[;\s]+/):line.split(';').map(s=>s.trim());
    if(fields.length===8 && fields.every(s=>s==='ERR'||/^-?\d+(?:[.,]\d+)?$/.test(s))) return fields;
  }
}
export function LabReadings({output}:{output:string}) {
  const row=lastSensorRow(output);
  return <details className="lab-readings"><summary>LV05 · posljednje potpuno očitanje</summary>
    {row?<table><thead><tr><th>Senzor</th><th>Temperatura (°C)</th><th>Relativna vlažnost (%)</th></tr></thead>
      <tbody>{names.map((name,i)=><tr key={name}><th scope="row">{name}</th><td>{row[i].replace('.',',')}</td><td>{i<2?'—':row[i+3].replace('.',',')}</td></tr>)}</tbody></table>
      :<p>Pričekaj redak s pet temperatura i tri vlažnosti.</p>}
    <p>ERR označuje nevaljano očitanje. LM35 i DS18B20 mjere samo temperaturu.</p>
  </details>;
}
