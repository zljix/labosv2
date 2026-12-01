import {thirdLesson} from '../putanje/plan';
import {type NativeId} from '../dvosati/native';
import {lessons as dvosati} from '../dvosati/guide';
import {studentLibraryFiles} from './studentLibrary';
import {stationVersion,stationProfile} from '../network/stationLab';
import {mqttVersion,mqttProfile} from '../network/mqttLab';
import {isHttpExercise} from '../network/httpLab';
import {currentCollectionVersion} from '../grading/collections';
import {runtimeAsset} from '../platform/assets';
import {newProject, type Project} from '../project/model';
import {emptyCircuit,makePart,terminals} from '../circuit/model';
import {S3} from '../boards/profiles';
import {oneWireCircuit} from '../circuit/oneWireExamples';
import {analogCircuit} from '../circuit/analogExamples';
import {loadEnvironmentDrivers} from '../circuit/environmentExamples';
import {AVR_LIBRARY_FILE,libraryManifest} from '../../public/avr-contract.mjs';
import {S3_BUILD_FILE,validateArtifact} from '../../public/s3-contract.mjs';
import {ledCircuit} from './CollectionProgram';
import {practices,type ExerciseId,type Practice} from './collectionPlans';
import type {Edition} from './IotUsPilot';
import type {Track} from './IotUsCatalog';

export interface PracticeKey {annualId?:string;yearId?:string;yearTrack?:Track;pilotId?:NativeId;track:Track;exercise:ExerciseId;edition:Edition}
export function readPractice(project:Project):PracticeKey|undefined{
  try{
    const k=JSON.parse(project.files['zbirka.json']);
    if(k.simulation===1 && (k.track==='iot'||k.track==='us') && Object.hasOwn(practices,k.exercise) &&
      k.edition===(project.language==='micropython'?'MicroPython':'Arduino'))return k;
  }catch{}
}

function setupRig(rig:Practice['rig']){
  const sensor=['temperature','calibration','compare','model','alarm','network','library'].includes(rig);
  const servo=['pwm','servo','model','alarm','network','library'].includes(rig);
  const alarm=rig==='alarm'||rig==='network';
  const led=rig==='light'||rig==='pwm'||(servo && rig!=='servo');
  const c=rig==='blink'?ledCircuit():sensor?oneWireCircuit('ds18b20'):rig==='light'?analogCircuit('temt6000'):emptyCircuit();
  const board=c.components[0],pads=terminals(board);
  const gpio=(n:number)=>pads.find(t=>t.gpio===n)!.pin;
  const ground=pads.find(t=>t.role==='ground')!.pin;
  const supply=pads.find(t=>t.role==='3v3')!.pin;
  function wire(from:string,pin:string,to:string,end:string,color='#087f8c'){
    c.wires.push({id:'cw'+c.wires.length,from:{component:from,pin},to:{component:to,pin:end},points:[],color});
  }
  function addLed(pin:number,y:number,name:string){
    const r=makePart('resistor',610,y,'r'+pin),diode=makePart('led',845,y,'led'+pin);
    r.properties.resistance=1000;r.label='1 kΩ';diode.label=name;diode.properties.color=pin===47?'red':'green';
    c.components.push(r,diode);
    wire(board.id,gpio(pin),r.id,'1');wire(r.id,'2',diode.id,'A');wire(diode.id,'K',board.id,ground,'#334155');
  }
  if(led)addLed(21,300,'LED cilja');
  if(alarm)addLed(47,435,'Alarm');
  if(servo){
    const power=makePart('powerSupply',375,605,'napajanje'),part=makePart('sg90',760,605,'servo');
    power.properties.supplyVoltage=5;c.components.push(power,part);
    wire(power.id,'+',part.id,'V+','#d04b46');wire(power.id,'-',part.id,'GND','#334155');
    wire(power.id,'-',board.id,ground,'#334155');wire(board.id,gpio(14),part.id,'SIG');
  }
  if(rig==='compare'){
    const d=makePart('dht22',810,150,'dht22'),r=makePart('resistor',800,50,'dhtPull');
    d.properties.moduleVoltage=3.3;r.properties.resistance=4700;c.components.push(d,r);
    wire(board.id,supply,d.id,'VCC','#d04b46');wire(board.id,ground,d.id,'GND','#334155');
    wire(board.id,gpio(5),d.id,'DATA');wire(r.id,'1',d.id,'VCC','#d04b46');wire(r.id,'2',d.id,'DATA');
  }
  return {c,sensor};
}

export async function createPractice(k:PracticeKey, options:{withBuild?:boolean; gradingVersion?:number}={}){
  const version=options.gradingVersion ?? currentCollectionVersion(k.track+'/'+k.exercise);
  const {rig}=practices[k.exercise],mp=k.edition==='MicroPython',ext=mp?'py':'ino',header=mp?'py':'h';
  async function source(path:string){
    const r=await fetch(runtimeAsset('pokusi/'+path));
    if(!r.ok)throw Error('Nije moguće učitati program simulacije: '+path);
    return r.text();
  }
  const station=stationVersion(k.track+'/'+k.exercise)>0;
  const {c,sensor}=setupRig(station||mqttVersion(k.track+'/'+k.exercise)?'network':rig);
  const http = k.track === 'iot' && isHttpExercise(k.exercise);
  const key=k.track+'/'+k.exercise, mqtt=mqttVersion(key)>0, mode=mqtt&&!http;
  const folder = station ? 'station' : http ? 'http' : mode?'mqtt':rig;
  let program=await source(folder+'/main.'+ext);
  const protocol=k.exercise==='V4.4'?'TCP':['V2.1','V2.2','V2.3'].includes(k.exercise)?'HTTP':'MQTT';
  if(rig==='network' && !http && !mode && !station)program=program.replace('"HTTP"',JSON.stringify(protocol));
  const project=newProject(program,(k.track==='iot'?'IoT':'US')+' · '+k.exercise+' · '+k.edition,S3,mp?'micropython':'arduino-cpp');
  project.circuit=c;
  if(http || mode || station){
    project.files['mreza.'+header]=await source(folder+'/mreza.'+header);
    c.components.find(part=>part.kind==='ds18b20')!.properties.temperature=http?25:k.exercise==='V2.S'?25.8:k.exercise==='V2.5'?28:29;
  }
  if(station)project.files['ucenik.'+header]=await source('station/'+k.exercise.replace('.','_')+'.'+header);
  if(sensor){
    project.files['ulazi.'+header]=await source('common/ulazi.'+header);
    if(mp){
      Object.assign(project.files,await loadEnvironmentDrivers('ds18b20'));
      if(rig==='compare')Object.assign(project.files,await loadEnvironmentDrivers('dht22'));
    }else{
      const libs=[{name:'OneWire',version:'2.3.8'},{name:'DallasTemperature',version:'4.0.6'}];
      if(rig==='compare')libs.push({name:'DHT',version:'1.4.6'});
      project.files[AVR_LIBRARY_FILE]=libraryManifest(libs);
    }
  }
  if(!station && ['model','alarm','library','network'].includes(rig))project.files['ventil.'+header]=await source('common/ventil.'+header);
  project.files['zbirka.json']=JSON.stringify({...k,...(http?{httpProfile:mp?'mp-http-1':'cpp-http-1'}:{}),...(mqtt?{mqttProfile:mqttProfile(project)}:{}),...(station?{stationProfile:stationProfile(project)}:{}),instructions:station?'v17':mqtt?'v16':http?'v15':'v14',simulation:1,answerOrder:1,...(version>1?{gradingVersion:version}:{})});
  const student = version===3 && (k.exercise==='V4.2' || k.exercise==='V4.3');
  if(student) {
    delete project.files['ventil.'+header];
    Object.assign(project.files,await studentLibraryFiles(mp));
  }
  if(!mp && options.withBuild!==false){
    const suffix=station?'-'+k.exercise.at(-1):rig==='network'&&!mode&&protocol!=='HTTP'?'-'+protocol.toLowerCase():'';
    const compiled=JSON.parse(await source(student ? 'biblioteka/pocetni-a.json' : folder+'/pocetni'+suffix+'.json'));
    await validateArtifact(project,compiled);
    project.files[S3_BUILD_FILE]=JSON.stringify(compiled);
  }
  if(k.pilotId==='C1-01'){
    project.files['c1-model.txt']=project.files[project.entryFile];
    project.files[project.entryFile]=await source('console/main.'+ext);
    if (!mp && options.withBuild !== false) {
      const boot = JSON.parse(await source('model/c1-poruka.json'));
      await validateArtifact(project,boot);
      project.files[S3_BUILD_FILE] = JSON.stringify(boot);
    }
  }
  if(k.pilotId)project.title=k.pilotId+' · '+dvosati[k.pilotId].title+' · '+k.edition;
  const yearly=k.yearId&&thirdLesson(k.yearTrack??k.track,k.yearId);
  if(yearly)project.title=yearly.id+' · '+k.exercise+' · '+k.edition;
  return project;
}
