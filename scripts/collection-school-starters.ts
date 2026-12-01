import {thirdYear,kindName} from '../src/putanje/plan';
import {recipes} from '../src/putanje/yearRecipes';
import {yearProfile} from '../src/putanje/yearGrading';
import {createYearStarter} from '../src/putanje/yearStarter';
import {forTrack,parent} from '../src/dvosati/native';
import {lessons as pilots,steps} from '../src/dvosati/guide';
import {studentInstructions} from '../src/grading/studentLibrary';
import {benchGroup,benchGoals} from '../src/grading/benchEvidence';
import {stationVersion,type StationId} from '../src/network/stationLab';
import {stationDetails} from '../src/network/stationCourse';
import {mqttVersion,type MqttId} from '../src/network/mqttLab';
import {mqttDetails} from '../src/network/mqttCourse';
import {advancedExercise,courseDetails} from '../src/network/httpCourse';
import {isHttpExercise} from '../src/network/httpLab';
import {labGuideVersion, labWord, createUrsLab, labIds, labTitle, ursLabSheets} from '../src/lessons/ursLab';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createPractice} from '../src/lessons/collectionSimulation';
import {practices} from '../src/lessons/collectionPlans';
import titles from '../src/lessons/iotUsTitles.json';
import {sequence,tracks,type Track} from '../src/lessons/IotUsCatalog';

export async function* schoolCollections() {
  for(const track of Object.keys(tracks) as Track[]) for(const id of ['P0',...sequence(track)]) {
    const folder=id.replace('.','_'), key=track+'/'+id;
    const templates:Record<string,string>={},words:Record<string,string>={}, previousTemplates:Record<string,string>={};
    const student=id==='V4.2'||id==='V4.3', group=benchGroup(key);
    for(const edition of ['Arduino','MicroPython'] as const){
      const mp=edition==='MicroPython',target=mp?'micropython':'s3-cpp';
      const sheet=JSON.parse(readFileSync('public/zbirke/'+folder+'/'+edition+'.json','utf8'));
      const inputs=Object.entries(sheet.files) as [string,string][];
      const word=inputs.find(([name])=>name.endsWith('.docx'))!;
      words[target]=createHash('sha256').update(readFileSync('public/zbirke/'+word[1])).digest('hex');
      const project=await createPractice({track,exercise:id as keyof typeof titles,edition});
      // Preserve physical station work separately from the executable simulator source.
      const station=inputs.filter(([name])=>/\.(py|ino|cpp|h)$/.test(name));
      if(id==='V4.3' && !mp)for(const name of ['LabHardware.h','VentModelUcenik.h','VentModelUcenik.cpp']){
        station.push(['VentModelUcenik/'+name,'V4_2/Arduino/VentModelUcenik/'+name]);
      }
      for(const [name,path] of station){
        const extension=name.split('.').pop()!;
        const stem=name.slice(0,-extension.length-1).split('/').map(part=>part.replace(/^(?=\d)/,'p')).join('/');
        project.files['postaja/'+extension+'/'+stem+'.txt']=readFileSync('public/zbirke/'+path,'utf8');
      }
      const filename=track+'-'+folder+'-'+target+'.json';
      templates[target]=filename;
      yield {starter:{filename,project,key:key+'/'+target}};
      if(student){
        const legacy=await createPractice({track,exercise:id,edition},{gradingVersion:2});
        for(const [name,value] of Object.entries(project.files)) if(name.startsWith('postaja/'))legacy.files[name]=value;
        const priorFile=track+'-'+folder+'-'+target+'-starija.json';
        previousTemplates[target]=priorFile;
        yield {starter:{filename:priorFile,project:legacy,key:key+'/'+target}};
      }
    }
    const sheet=JSON.parse(readFileSync('public/zbirke/'+folder+'/MicroPython.json','utf8'));
    const course=advancedExercise(key), st=stationVersion(key)?stationDetails[id as StationId]:undefined, md=st??(mqttVersion(key)?mqttDetails[id as MqttId]:undefined), details=md?{instructions:md.steps.join(' '),question:md.question}:course && courseDetails[course];
    yield {entry:{set:track,key,lessonId:id,variantId:track,code:id,title:titles[id as keyof typeof titles],variantTitle:tracks[track],
      ...(student?{templatesByProfile:{['26C-'+track+'-'+id+'@1']:previousTemplates,['26C-'+track+'-'+id+'@2']:previousTemplates}}:{}),
      guideVersion:st?'v17':md?'v16':isHttpExercise(id)?'v15':'v14',wordHashes:words,goal:sheet.goal,before:sheet.hours,change:student?studentInstructions:group?benchGoals[group].join(' '):details?details.instructions:id==='V2.1'?'Pošalji OPEN, CLOSE i AUTO iz virtualnog preglednika te usporedi potvrde i izlaze.':practices[id as keyof typeof titles].change,fault:'',
      expected:student?studentInstructions:group?benchGoals[group].join(' '):details?details.instructions:'Zabilježi početni i izmijenjeni pokus te odgovori na pitanje za bodovanje. U Word upiši opažanja sa školske postaje.',concepts:[],questions:[details?details.question:practices[id as keyof typeof titles].question],criteria:['Postupak i tehnička ispravnost','Praktični dokazi iz učeničkog Worda','Objašnjenje opažanja i zaključak'],targets:Object.keys(templates),templates}};
  }
  for(const track of Object.keys(tracks) as Track[])for(const id of forTrack(track)){
    const key=track+'/'+id,l=pilots[id],templates:Record<string,string>={};
    for(const edition of ['Arduino','MicroPython'] as const){
      const target=edition==='Arduino'?'s3-cpp':'micropython',filename=track+'-'+id+'-'+target+'.json';
      templates[target]=filename;
      const project=await createPractice({track,edition,exercise:parent[id],pilotId:id});
      yield {starter:{filename,project,key:key+'/'+target}};
    }
    yield {entry:{set:track,key,lessonId:parent[id],variantId:track,code:id,title:l.title,variantTitle:tracks[track],guideVersion:id==='C1-01'?'29A':'28E',minutes:90,wordHashes:{},goal:l.task,before:steps[id][0],change:steps[id][2],fault:steps[id][3],expected:l.proof,concepts:[],questions:[l.proof],criteria:[...steps[id].slice(1)],targets:Object.keys(templates),templates}};
  }
  for(const track of ['iot','us'] as const)for(const l of thirdYear(track).filter(l=>Object.hasOwn(recipes,l.id))){
    const key=track+'/'+l.id,profile=yearProfile(key),templates:Record<string,string>={};
    for(const edition of ['MicroPython','Arduino'] as const){
      const target=edition==='Arduino'?'s3-cpp':'micropython',filename=track+'-'+l.id+'-'+target+'.json';
      templates[target]=filename;
      yield {starter:{filename,key:key+'/'+target,project:await createYearStarter(track,l,edition)}};
    }
    yield {entry:{set:track,key,lessonId:profile.contract.refs[0].key.split('/')[1],variantId:track,code:l.id,title:l.title,
      variantTitle:tracks[track],guideVersion:'29B',minutes:90,wordHashes:{},goal:l.task,before:'1. sat · '+kindName(l.firstKind),
      change:'2. sat · '+kindName(l.secondKind),fault:'',expected:l.proof,concepts:[],questions:[profile.contract.question],
      criteria:profile.criteria.map(c=>c.description),targets:Object.keys(templates),templates}};
  }
  yield* schoolUrsLabs();
}

async function* schoolUrsLabs() {
  for (const id of labIds) {
    const sheet = ursLabSheets[id];
    const key = 'urs-lv/' + id;
    const plc = id === 'LV16', target = plc ? 'micropython' : 'nano';
    const filename = 'urs-lv-' + id + '-' + target + '.json';
    const project = await createUrsLab(id);
    yield {starter:{filename,project,key:key + '/' + target}};
    const guideVersion=labGuideVersion(id,project);
    const word = readFileSync('public/zbirke/urs-lv/' + id + '/' + labWord(id,guideVersion));
    yield {entry:{
      set:'urs-lv', key, lessonId:id, variantId:'urs-lv', code:id, title:sheet.title,
      variantTitle:labTitle + ' · P1–P3', guideVersion, wordHashes:{[target]:createHash('sha256').update(word).digest('hex')},
      goal:sheet.goals[0], before:plc ? 'Structured Text · model PLC-a u Labosu i CODESYS na postaji.' : 'Arduino Nano classic · 90 min.',
      change:sheet.tasks.map((task,i) => 'P' + (i + 1) + ' · ' + task).join('\n'), fault:'',
      expected:'Spremi P1, P2 i P3 za zasebnu provjeru. Predaj Word s cijelim programom i opažanjima iza svakog podzadatka.',
      concepts:[], questions:sheet.questions, criteria:sheet.tasks.map((task,i) => 'P' + (i + 1) + ' · ' + task),
      targets:[target], templates:{[target]:filename}
    }};
  }
}
