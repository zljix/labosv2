import {LabStationEvidence} from './LabStationEvidence';
import {DetachedView} from '../app/DetachedView';
import {labHints} from '../grading/labCriteria';
import {LabCapture, labSaved, savedSupport, type SaveCapture} from './CaptureButtons';
import {partialLab,rubricVersion,ursRubrics} from '../grading/ursRubrics';
import {ledConditions} from '../grading/ledRubric';
import {displayLabel, usesDisplayLabel, labelInstruction} from '../grading/displayLabel';
import {useState} from 'react';
import {CollectionDownload} from './CollectionDownload';
import {labGuideVersion, labWord, labAsset, labIds, labTitle, levelNames, plcFiles, stationCode, ursLabSheets as sheets, type LabId} from './ursLab';
import type {SimulationFrame} from '../circuit/compile';
import type {Project} from '../project/model';

const trial: Record<LabId,string> = {
  LV01:'Prati pokaznik D13 i poruke u konzoli. D13 je ugrađena LED na Nanu. Dodatna LED i otpornik na crtežu prikazuju isti izlaz u simulatoru. Na postaji za ovaj pokus uzmi Nano i USB kabel. Izmjeri razmak između dvaju uključenja.',
  LV02:'U prikazu zaslona pronađi poruku i broj sekundi. Za P2 prati isti kut zaslona nekoliko sekundi.',
  LV03:'U živim ulazima zadaj dvije različite temperature za LM35 i DS18B20. Usporedi očitanja u istom ciklusu.',
  LV04:'Promijeni temperaturu i vlagu svakog senzora zasebno. Pričekaj novi ciklus i usporedi dva retka ispisa.',
  LV05:'Otvori žive ulaze svih pet senzora. U konzoli prati pet temperatura i tri vlažnosti. Pričekaj novi redak nakon svake promjene.',
  LV06:'Pomakni potenciometar na 0 %, 50 % i 100 %. Prati zadani kut, položaj serva i trajanje impulsa.',
  LV07:'Pritisni i otpusti tipkalo. Usporedi boju i tekst na TFT-u sa stanjem releja. Ponovi pokus.',
  LV08:'Mijenjaj klizač potenciometra i tlak BMP180 zasebno. Usporedi OLED i serijski ispis nakon novog mjerenja.',
  LV09:'Mijenjaj osvjetljenje u oba smjera. Zabilježi dva očitanja ADC-a pri kojima se stanje releja promijenilo.',
  LV10:'Pošalji dvije tipke s virtualnog NEC daljinskog. U konzoli očitaj adresu i naredbe koje ćeš upotrijebiti u P1.',
  LV11:'Pomakni razinu od 0 % do 100 % i natrag. Promatraj relej s obje strane praga i između pragova.',
  LV12:'Pritisni i otpusti tipku. Prati četiri znamenke i relej do kraja ciklusa. Za P3 vrati spremljeni program P1.',
  LV13:'Promijeni zadanu temperaturu potenciometrom i očitanje DS18B20 u živim ulazima. Usporedi pragove i relej.',
  LV14:'Kreni s potenciometrom na 0 %, zatim ga povisi. Prati radni omjer i aktiviraj STOP na D2. Otpusti STOP, vrati potenciometar na 0 % pa ga povisi. Izlaz D5 ostaje isključen. Za novi pokus vrati potenciometar na nulu, odaberi „Resetiraj program” i zatim povisi vrijednost.',
  LV15:'Pritisni START i prati četverofaznu pobudu na pokaznicima IN1–IN4. Konzola javlja kraj pomaka. Na postaji izmjeri kut osovine 28BYJ-48 i usporedi ga s predviđanjem.',
  LV15B:'Na A4988 prati broj impulsa, smjer i modelirani kut. Za novi pomak otpusti START pa ga ponovno pritisni.',
  LV16:'U prikazu sklopa pritisni i otpusti Start pa aktiviraj STOP. Ponovi s prekidom zaštite. U konzoli usporedi ulaze s izlazom MOTOR.'
};

function Materials({id,project}:{id:LabId;project?:Project}) {
  const sheet = sheets[id];
  return <div className="lesson-inline-actions">
    <CollectionDownload href={labAsset(id + '/' + labWord(id,labGuideVersion(id,project)))}>Učenički Word · {id}</CollectionDownload>
    {sheet.files.map(file => <CollectionDownload key={file} href={labAsset(id + '/' + file)}>
      {id === 'LV16' ? file.includes('deklaracije') ? 'PLC deklaracije' : 'ST program za CODESYS' : 'Početni program za Arduino IDE'}
    </CollectionDownload>)}
    {id !== 'LV16' && <CollectionDownload href={labAsset('00_Upute_za_programe.md')}>Upute za programe na postaji</CollectionDownload>}
    {id === 'LV05' && <CollectionDownload href={labAsset('AHTxx_1.2.0.zip')}>Knjižnica AHTxx za postaju</CollectionDownload>}
  </div>;
}

export function UrsLabCatalog({initial, busy, open}:{initial?:LabId; busy:boolean; open:(id:LabId)=>void}) {
  const [id, setId] = useState<LabId>(() => {
    if (initial) return initial;
    try {
      const last = localStorage.getItem('labos.urs-lv.v7');
      if (last && Object.hasOwn(sheets,last)) return last as LabId;
    } catch { /* Storage may be unavailable in a private session. */ }
    return 'LV01';
  });
  const sheet = sheets[id];
  return <section className="lesson-content urs-lab-catalog">
    <h3>{labTitle}</h3>
    <p>16 vježbi po 90 minuta i dodatna izvedba LV15B. U svakoj vježbi mijenjaš početni program kroz tri podzadatka i zapisuješ rezultat u svoj radni list.</p>
    <label>Vježba <select value={id} onChange={e => {
      const value = e.target.value as LabId;
      setId(value);
      try { localStorage.setItem('labos.urs-lv.v7', value); } catch {}
    }}>{labIds.map(key => <option value={key} key={key}>{key} · {sheets[key].title}</option>)}</select></label>
    <h4>{id} · {sheet.title}</h4>
    <ul>{sheet.goals.map(g=><li key={g}>{g}</li>)}</ul>
    <button className="primary" disabled={busy} onClick={() => open(id)}>Otvori vježbu i simulaciju</button>
    <p className="lesson-small">{id === 'LV16' ? 'PLC · Structured Text · simulator u Labosu ili CODESYS na postaji' : 'Arduino Nano classic · Arduino C++'}</p>
    <details><summary>Tri podzadatka</summary>
      <ol>{sheet.tasks.map((task,i) => <li key={i}><b>P{i + 1} · {levelNames[i]}.</b> {task}</li>)}</ol>
    </details>
    <Materials id={id}/>
  </section>;
}

interface PanelProps {
  coils?:NonNullable<SimulationFrame['avr']>['coils']; id: LabId; project: Project; run:()=>void; circuit:()=>void; edit:(file:string)=>void;
  catalog:()=>void; change:(label:string, files:Record<string,string>)=>void; compile:()=>void; version:number; capture:SaveCapture; go:(step:number)=>void;
}
export function UrsLabPanel({id, project, run, circuit, edit, catalog, change, compile, coils, version, capture, go}:PanelProps) {
  const [feedback, setFeedback] = useState('');
  const [confirm, setConfirm] = useState('');
  const sheet = sheets[id], plc = id === 'LV16';
  const partial = partialLab('urs-lv/'+id);
  const criteria = partial && version === rubricVersion(partial) ? ursRubrics[partial] : id === 'LV01' && version === 2 ? ledConditions : undefined;
  const files = plc ? plcFiles : [project.entryFile];
  const key = (level:number, i:number) => 'P' + level + '-' + (plc ? plcFiles[i] : 'program.txt');
  function saved(level:number) {return labSaved(id,project,level);}
  const next = [1,2,3].find(n=>!saved(n));
  const labelled = usesDisplayLabel(id), rawLabel=project.files['oznaka-prikaza.txt'] ?? '';
  function restore(level:number) {
    const restored=Object.fromEntries(files.map((f,i) => [f, project.files[key(level,i)]]));
    change('Povratak na program P' + level, restored);
    setConfirm(''); setFeedback('U uređivaču je sada spremljeni program P' + level + '.');
  }
  function sheetCode(level:number) {
    if (plc) return files.map((_,i) => project.files[key(level,i)]).join('\n\n');
    return stationCode(project.files[key(level,0)]);
  }
  const preparation = <>
    <LabStationEvidence id={id}/>
    <details><summary>Priprema i pojmovi</summary>{sheet.theory.map((p,i) => <p key={i}>{p}</p>)}</details>
  </>;
  const firstTrial = <><h3>Početni program i pokus</h3><p>{trial[id]}</p>
      {id==='LV05'&&<p>Redoslijed stupaca je LM35, DS18B20, DHT11, DHT22 i AHT10 (°C), zatim relativna vlažnost DHT11, DHT22 i AHT10 (%). UZ označuje jedan uzorak u tvojem programu. ERR znači da mjerenje nedostaje. Odaberi „Odspojen DQ”, provjeri drugi stupac pa vrati uredan prijenos.</p>}
      {['LV07','LV09','LV10','LV11','LV12','LV13'].includes(id) && <p>Kontakti COM, NO i NC u ovoj vježbi ostaju slobodni. U prikazu releja prati pobudu zavojnice.</p>}
      {plc ? <p>Uređuješ deklaracije i tijelo programa u jeziku ST. Labos izvodi ciklus svakih 20 ms. Podržani su BOOL, TIME, TON, logički izrazi i IF/ELSIF/ELSE. STOP i prekid zaštite dok su pritisnuti ukidaju odgovarajuće dopuštenje.</p>
        : <p>Pokreni početni program. Nakon izmjene koda odaberi Prevedi za Nano, zatim ponovno pokreni simulaciju.</p>}
  </>;
  const questions = <details><summary>Pitanja iz radnog lista</summary><ol>{sheet.questions.map((q,i)=><li key={i}>{q.replace(/^\d+\.\s*/, '')}</li>)}</ol></details>;
  function taskGuide(i:number) {
    const n = i + 1;
    return <><h4 id={'collection-step-'+n} tabIndex={-1}>P{n} · {levelNames[i]} · {n===3?4:3} boda</h4>
      {plc&&n===2&&<p>TON je vremenski član s odgodom uključenja. IN pokreće mjerenje, PT je zadano trajanje, a Q postaje TRUE nakon neprekinutog trajanja PT. Za lampicu s PT = T#2s ulaz od 2,5 s upali lampicu, a prekid nakon 1 s poništi mjerenje. Isti postupak sada primijeni na zahtjev motora.</p>}
      <p>{sheet.tasks[i]}</p>
      {(!criteria || partial) && <p><b>Uvjet provjere.</b> {labHints[id][i]}</p>}
      {criteria && <details><summary>Uvjeti provjere · po 1 bod</summary><ol>{criteria[i].map(c=><li key={c}>{c}</li>)}</ol></details>}
    </>;
  }
  return <article className="lesson-content urs-content" aria-label={id + ' laboratorijska vježba'}>
    <div className="lesson-title"><div><span className="lesson-kicker">{labTitle} · 90 min</span><h2>{id} · {sheet.title}</h2></div><button onClick={catalog}>Sve URS vježbe</button></div>
    <DetachedView title={id+' · '+sheet.title} label="Otvori URS upute u novoj kartici" contentClass="lesson-content urs-content">
      {preparation}
      <section>{firstTrial}</section>
      <h3>Izmjene programa</h3>
      {sheet.tasks.map((_,i)=><section key={i} className="urs-lab-task">{taskGuide(i)}
        <p><b>{saved(i+1)?'Program spremljen':'Program još nije spremljen'}</b></p></section>)}
      {labelled && version>=2 && <p>{labelInstruction(id)} Oznaka za ispis na zaslonu: <b>{displayLabel(id,rawLabel)||'upiši oznaku u glavnoj kartici'}</b>.</p>}
      {questions}
      <Materials id={id} project={project}/>
    </DetachedView>
    {next!==1&&<button className="lesson-resume" onClick={()=>go(next??3)}>{next?'Nastavi na P'+next:'Otvori spremljeni P3'}</button>}
    {preparation}
    <section>{firstTrial}
      <div className="lesson-inline-actions"><button className="primary" onClick={run}>Pokreni simulaciju</button>
        <button onClick={circuit}>Otvori sklop i ulaze</button>
        {files.map((f,i) => <button key={f} onClick={() => edit(f)}>{plc ? i === 0 ? 'Uredi deklaracije' : 'Uredi ST program' : 'Uredi početni program'}</button>)}
        {!plc && <button onClick={compile}>Prevedi za Nano</button>}
      </div>
    </section>
    {id === 'LV15' && <section><h3>Pomak prema slijedu pobude</h3>
      <p>Brojilo prati četiri pokaznika pločice ULN2003. Za procjenu kuta uzima početnu fazu 0 i nazivnih 4096 polukoraka po okretaju.</p>
      {coils ? <p>Stabilne pobude: {coils.commands} · Polukoraci sa smjerom: {coils.steps} · Procijenjeni kut: {(coils.steps * 360 / 4096).toLocaleString('hr-HR',{maximumFractionDigits:2})}° · Nepravilan prijelaz: {coils.errors}</p> : <p>Pokreni program i pritisni START.</p>}
    </section>}
    <section><h3>Izmjene programa</h3><p>Nakon svakog pokusa spremi cijelu inačicu programa. U Word je zalijepi neposredno ispod pripadajućeg podzadatka pa dodaj rezultat i odgovore.</p>
      {labelled&&<label className="lesson-answer">{id==='LV02'?'Ime prikazano na OLED-u':'Inicijali prikazani na TFT-u'}
        <input maxLength={id==='LV02'?20:3} value={rawLabel} onChange={e=>change('Oznaka prikaza',{'oznaka-prikaza.txt':e.target.value})}/>
        {version>=2&&<><span>{labelInstruction(id)} Slova č, ć, đ, š i ž na pokazniku pišemo kao c, c, d, s i z.</span>
          <output>Oznaka za ispis na zaslonu: <b>{displayLabel(id,rawLabel)||'upiši valjanu oznaku'}</b></output></>}
        </label>}
      {sheet.tasks.map((_,i) => {
        const n = i + 1, exists = saved(n);
        let same = false;
        try {same = exists && project.files['P'+n+'-sklop.json']===savedSupport(id,project,n,version) && files.every((f,j)=>project.files[f]===project.files[key(n,j)]);} catch {}
        const note = 'P' + n + '-opazanje.txt';
        return <section key={n} className="urs-lab-task">{taskGuide(i)}
          {id==='LV12'&&n===3&&saved(1)&&<button onClick={()=>setConfirm('base3')}>Vrati P1 kao polazište za P3</button>}
          {confirm==='base3'&&n===3&&<div><p>Zamijeniti kod u uređivaču spremljenim P1? Spremljeni P2 možeš otvoriti naknadno.</p><button onClick={()=>restore(1)}>Potvrdi zamjenu</button> <button onClick={()=>setConfirm('')}>Odustani</button></div>}
          <label className="lesson-answer">Opažanje za P{n}<textarea rows={2} maxLength={3000} value={project.files[note] ?? ''}
            onChange={e => change('Opažanje za P' + n, {[note]:e.target.value})}/></label>
          <div className="lesson-inline-actions"><LabCapture id={id} project={project} level={n} version={version} save={capture}/>
            {exists && !same && <button onClick={() => setConfirm('restore' + n)}>Vrati P{n} u uređivač</button>}
          </div>
          {confirm === 'restore' + n && <div><p>Zamijeniti trenutačni kod ovom spremljenom inačicom?</p><button onClick={() => restore(n)}>Potvrdi zamjenu</button> <button onClick={() => setConfirm('')}>Odustani</button></div>}
          {exists && <details><summary>Cijeli program P{n} za Word</summary>
            <textarea aria-label={'Program P' + n + ' za Word'} rows={7} readOnly value={sheetCode(n)} onFocus={e=>e.target.select()}/>
            <button onClick={async () => {
              try { await navigator.clipboard.writeText(sheetCode(n)); setFeedback('Program P' + n + ' kopiran je za Word.'); }
              catch { setFeedback('Označi tekst programa u polju i kopiraj ga u Word.'); }
            }}>Kopiraj program P{n}</button>
          </details>}
        </section>;
      })}
      <p role="status">{feedback}</p>
    </section>
    <section><h3>Radni list za predaju</h3>
      <p>Spremljene inačice programa: {levelNames.filter((_,i) => saved(i + 1)).length} od 3. U popunjenom Wordu predaješ sva tri programa, opažanja i odgovore.</p>
      <Materials id={id} project={project}/>
      {questions}
    </section>
  </article>;
}
