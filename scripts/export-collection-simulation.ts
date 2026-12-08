import {hasNetworkEvidence,evidenceRows,evidenceInstructions} from '../src/network/collectionEvidence';
import {benchGroup,benchGoals,prototypePart} from '../src/grading/benchEvidence';
import {practiceCriteria} from '../src/grading/practiceCriteria';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {zipSync,strToU8} from 'fflate';
import {practices,type ExerciseId} from '../src/lessons/collectionPlans';
import {mqttDetails} from '../src/network/mqttCourse';
import {currentCollectionGuide,collectionMaterialPath} from '../src/lessons/collectionGuide';
import {libraryFile} from '../src/lessons/studentLibrary';
import {thresholdSteps,stationDetails} from '../src/network/stationCourse';
import {courseDetails} from '../src/network/httpCourse';
import {wordLines} from '../src/grade4/report';
import {exportZip} from '../src/project/archive';
import {parseProject} from '../src/project/model';
const read=(file:string)=>JSON.parse(readFileSync('.build/school-catalog/'+file,'utf8'));
const entries=read('catalog.json').entries;
for(const entry of entries){
  if(entry.key!==entry.set+'/'+entry.lessonId||!['iot','us'].includes(entry.set)||!Object.hasOwn(practices,entry.lessonId))continue;
  const id=entry.lessonId as ExerciseId, plan=practices[id];
  const specialized=stationDetails[id as keyof typeof stationDetails]??mqttDetails[id as keyof typeof mqttDetails];
  const http=courseDetails[id as keyof typeof courseDetails];
  const originalSteps=specialized?.steps??(http?[http.instructions]:[plan.task,plan.change]);
  const originalQuestion=specialized?.question??http?.question??plan.question;
  for(const [target,filename] of Object.entries(entry.templates)){
    const project=parseProject(read(String(filename)));
    for(const name of Object.keys(project.files)) if(name.startsWith('postaja/')) delete project.files[name];
    if(process.argv.includes('--revised-only') && currentCollectionGuide(id)!=='sim30T')continue;
    const mp=target==='micropython';
    let steps:readonly string[]=originalSteps,question:string=originalQuestion;
    let preparation='Otvori pojedinačnu vježbu u Labosu. Sve korake izvedi u simulatoru.';
    if(id==='V4.2'||id==='V4.3'){
      preparation=(id==='V4.3'?'Odaberi „Učitaj svoju biblioteku” i učitaj datoteku iz V4.2 u istom jeziku. ':'')+
        'Otvori '+libraryFile(project)+'. Dopuni S1 (provjera i korekcija temperature), S2 (dopušteni impuls) i S3 (prihvat naredbe nakon inicijalizacije). '+
        (mp?'Postavi DOVRSENO = True.':'Postavi BIBLIOTEKA_DOVRSENA = true i ponovno prevedi program.');
      steps=['Odaberi program A i pokreni ga. U živim ulazima zadaj 24, 29 pa 24 °C. Pričekaj svako očitanje, zabilježi položaj serva i spremi pokus A.',
        'Odaberi program B i pokreni ga s istom bibliotekom. Prati položaj u trećoj i sedmoj sekundi. Spremi pokus B.'+(id==='V4.2'?' Odaberi „Preuzmi svoju biblioteku” za prijenos u V4.3.':'')];
      question='Što se nakon jedne izmjene biblioteke promijenilo u oba programa?';
    }else if(id==='V2.1'){
      preparation='U prikazu Mreža pokreni virtualnu pločicu i otvori njezin virtualni preglednik. ACK označava potvrdu uređaja, a cmd_id broj naredbe.';
      steps=['Usporedi tri uzastopna mjerenja u konzoli i pregledniku. Poveži svaki par oznakom uređaja, pokretanja i brojem uzorka.',
        'Pošalji OPEN, CLOSE i AUTO. Za svaku naredbu pomakni razmjenu do potvrde. Usporedi cmd_id, cilj i simulirani izlaz, zatim odaberi „Spremi pokus”.'];
    }else if(id==='V2.2'){
      steps=['Pokreni pločicu pri 2000 ms. Označi tri uzastopna uzorka, upiši dva razmaka i odaberi „Zabilježi izračun”. Spremi početnu seriju.',
        'Promijeni INTERVAL_MS na 3000 i odaberi „Pokreni novu seriju”. S tri nova uzorka ponovi izračun i spremi seriju za 3000 ms.',
        'Vrati INTERVAL_MS na 2000 i pokreni novu seriju. U istom pokretanju ispitaj 26,5 → 27 → 26,5 → 26 °C i očitaj LED21. Usporedi broj i vrijeme jednog uzorka nakon dva osvježavanja preglednika. Zabilježi oba razmaka i spremi povratnu seriju.'];
    }else if(id==='V2.3'){
      steps=['U Mreži označi isti uzorak u konzoli i pregledniku. Pošalji OPEN i pomakni sat do potvrde. U Prometu označi '+(mp?'POST /api/update čiji odgovor sadrži OPEN i cmd_id.':'POST /api/state čiji zahtjev sadrži prihvaćeni ack.cmd_id za OPEN. Ogledni ključ pronađi na kartici uređaja.')+' Vrati AUTO, provjeri prikaz u99 pa u07 i spremi HTTP pokus.',
        'Odaberi „Otvori MQTT program”. '+mqttDetails[id].steps[1]];
    }else if(id==='V4.6'){
      preparation='U prikazu Mreža nakon svake izmjene odaberi „Pokreni novu inačicu”. Svako pokretanje ima zasebnu oznaku.';
      steps=[stationDetails[id].steps[0].replace(/^A · /,''),thresholdSteps.B,thresholdSteps.C];
    }
    const extra:string[]=[];
    if(currentCollectionGuide(id)==='sim30S'){
      const graded=practiceCriteria[id];
      preparation='Otvori pojedinačnu vježbu u simulatoru. Prije pokretanja upiši predviđanje. Nakon izmjene koda '+(mp?'ponovno pokreni program.':'prevedi i ponovno pokreni program.');
      steps=[plan.task+' '+graded.baseline+' Pričekaj ispis i odaberi „Zabilježi početni pokus”.',
        graded.change+' Za spremanje odaberi „Zabilježi izmijenjeni pokus” dok je traženo stanje još prikazano.'];
      if(id==='V1.4')steps=[steps[0],plan.change+' Odaberi „Zabilježi izmijenjeni pokus”.'];
      const group=benchGroup(entry.key);
      if(group){
        const actions={
          probe:['Odaberi „Istosmjerni napon”, uključi napajanje mjernog modela i postavi sonde na naponski vod i masu.','Odaberi „Kontinuitet vodiča”. Sačuvaj položaj obiju sondi prije i nakon popravka. Za svako stanje odaberi „Zabilježi očitanje sondi”.'],
          divider:['R je otpor donjeg otpornika prema masi, a LDR otpor osvjetljivanog senzora. Upiši predviđanje pa odaberi „Zabilježi točku djelitelja”.','Ponovno upiši predviđanje i zabilježi drugu točku. Usporedi oba ADC očitanja.'],
          reference:['Korekciju izračunaj kao referentnu vrijednost umanjenu za sirovo očitanje. Odaberi „Zabilježi usporedbu”.','Za svaku dodatnu referencu spremi zasebnu usporedbu i zapiši preostalo odstupanje.'],
          prototype:['Usporedi uloge ponuđenih dijelova, upiši razlog i odaberi „Zabilježi odabir dijela”.',
            'Prati '+(prototypePart(id)==='SG90'?'signal SIG serva i GPIO14':'podatkovni priključak DQ senzora i GPIO4')+'. Odaberi „Zabilježi stanje prototipa” jednom pri prekidu i ponovno nakon obnove vodiča.']
        }[group];
        extra.push('Mjerna postaja i zapisnik pokusa','Otvori istoimeni odjeljak u vježbi. Uz spremljene pokuse A i B priloži sljedeća mjerenja.');
        benchGoals[group].forEach((goal,index)=>extra.push(goal+' '+actions[index],'Moje mjerenje i opažanje:'));
      }
      extra.push('Pitanje za bodovanje',graded.question,'Odaberi odgovor u simulatoru. U zaključku obrazloži opažanje iz svojeg pokusa.');
    }
    if(hasNetworkEvidence(id)){
      const station=id.startsWith('V4.');
      preparation=station?'Uredi '+(mp?'ucenik.py':'ucenik.h')+' prema prvom koraku. '+(mp?'Pločica je TCP klijent i šalje redak JSON-a.':'Pločica preko MQTT brokera prima naredbe i šalje potvrde.')+' U prikazu Mreža pokreni virtualnu pločicu.':
        'U prikazu Mreža pokreni virtualnu pločicu. Broker prosljeđuje MQTT poruke prema temi. ACK je potvrda uređaja, a cmd_id povezuje naredbu s njezinom potvrdom.';
      preparation+=' LED21 pokazuje cilj otvora.'+(['V2.5','V2.6','V4.5'].includes(id)?' LED47 pokazuje stanje alarma.':'');
      if(['V2.S','V2.4','V2.6','V4.4'].includes(id))preparation+=' Opcija „Pauziraj nadzor” prekida nadzorne poruke. Nastavi pomicati simulirani sat i prati broj uzorka dok je nadzor zaustavljen.';
      extra.push(evidenceInstructions(id));
    }
    const dir='public/zbirke/'+collectionMaterialPath(entry.key,target,'');
    mkdirSync(dir,{recursive:true});
    const criteria=entry.gradingSupport[target].criteria.map((row:{description:string,maxPoints:number})=>row.description+' ('+row.maxPoints+' b.)');
    const lines=[id+' · '+entry.title,project.title,'Ime i prezime: ____________________',preparation,
      ...steps.flatMap((step:string,i:number)=>['Pokus '+String.fromCharCode(65+i),step,'Predviđanje:','Opažanje i zapis iz simulacije:']),
      ...extra,'Provjeri svoj rad',...criteria,'Zaključak',question,'Moj odgovor:'];
    if(hasNetworkEvidence(id))lines.push('Tablica opažanja · upiši vrijednosti iz vlastitog pokusa');
    const word=wordLines(lines,hasNetworkEvidence(id)?evidenceRows(id):undefined);
    writeFileSync(dir+'/List.docx',word);
    writeFileSync(dir+'/Prilozi.zip',zipSync({'List.docx':word,'Projekt.zip':exportZip(project),'Upute.txt':strToU8('Raspakiraj Prilozi.zip. Otvori Projekt.zip kroz uvoz projekta u Labosu i upiši rezultate u List.docx.')}));
  }
}
