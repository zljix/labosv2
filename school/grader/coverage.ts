import {stationKey} from '../../src/putanje/stationWorksheet';
import {thirdYear} from '../../src/putanje/plan';
import {recipes} from '../../src/putanje/yearRecipes';
import {projects} from '../../src/lessons/catalogProjects';
import {worksheetByCode,worksheetFor,starterCodes} from '../../src/radni-listovi/catalog';
import {forTrack} from '../../src/dvosati/native';
import {lessons as pilots} from '../../src/dvosati/guide';
import {activeAssignableUnits,pathNames} from '../../src/grade4/catalog';
import {teachingLesson,URS_GUIDE_VERSION} from '../../src/lessons/ursTeaching';
import {ursLessons,ursTargets,variantAvailable,type UrsTarget} from '../../src/lessons/ursCatalog';
import {lessons} from '../../src/lessons/catalog';
import registry from './profiles.json';
import {course} from '../../src/plc/course';
import {r5Course} from '../../src/plc/profiles/course-r5';
import {sequence,tracks,type Track} from '../../src/lessons/IotUsCatalog';
import titles from '../../src/lessons/iotUsTitles.json';
import {labIds,ursLabSheets} from '../../src/lessons/ursLab';

const families:Record<string,[string,string]>={
  gpio:['inputs','Osnovni ulazi i senzori'],regulator:['actuators','Aktuatori i regulacija'],
  weather:['inputs','Osnovni ulazi i senzori'],analog:['inputs','Osnovni ulazi i senzori'],
  dht:['inputs','Osnovni ulazi i senzori'],onewire:['inputs','Osnovni ulazi i senzori'],
  encoder:['inputs','Osnovni ulazi i senzori'],ir:['inputs','Osnovni ulazi i senzori'],
  actuators:['actuators','Aktuatori i regulacija'],stepper:['actuators','Aktuatori i regulacija'],
  displays:['displays','Zasloni i dodir'],spi:['displays','Zasloni i dodir'],touch:['displays','Zasloni i dodir'],
  storage:['storage','RTC i SD'],optical:['inputs','Osnovni ulazi i senzori'],radio:['radio','Dva radio čvora'],
  levels:['inputs','Osnovni ulazi i senzori'],i2cLevels:['inputs','Osnovni ulazi i senzori'],
};

export function gradingSupport(taskKey:string,target:string){
  const profile=[...registry.profiles].reverse().find(p=>p.taskKey===taskKey&&p.targets.includes(target));
  return profile?{status:'supported' as const,profileId:profile.id,checkerVersion:profile.checkerVersion,
    title:profile.title,instructions:profile.instructions,criteria:profile.criteria,maxPoints:profile.criteria.reduce((n,c)=>n+c.maxPoints,0),
    reason:profile.checkerVersion==='29D.1'?'Mjerna tablica i izračun do 4 boda, nastavnički pregled do 6 bodova.':'Dostupna je verzionirana poslužiteljska provjera za ovaj cilj.',
    requirement:profile.checkerVersion==='29D.1'?'Poslužitelj provjerava mjernu tablicu i izračun, nastavnik potvrđuje izvedbu i obrazloženje.':profile.checkerVersion==='28E.1'?'Ponovno izvođenje zabilježenih ulaza i usporedba stvarnog ishoda s odgovorom.':profile.checkerVersion==='28D.1'?'Poslužitelj ponavlja zahtjeve i provjerava predviđanja, pohranu i tumačenje.':profile.kind==='grade4-station'?'Školski Linux provjeravač izvršava izvor i pokuse A i B u izoliranoj postaji.':profile.kind==='plc-panel-r5'?'Izvodi se predani LAD/FBD uz model R5, 100 ms i zasebne tragove A/B.':profile.kind==='plc-panel'?'Izvodi se predani dijagram uz model R4 i virtualni sat.':target==='micropython'?'Školski Linux provjeravač s izoliranim izvođenjem izvora.':
      'Za promijenjeni Arduino izvor uključi lokalno izolirano prevođenje. Bez prevoditelja vrijedi samo točan izvor iz pouzdanog kataloga.',
    evidence:profile.checkerVersion==='IoT2.1'?'verification/iot-workshops.test.ts':profile.checkerVersion==='US2-R1.1'?'verification/us2-workshop-grading.test.ts':profile.checkerVersion==='30A.1'?'verification/temperature-samples.test.ts':profile.checkerVersion==='29D.1'?'verification/year-school-29d.test.ts':profile.checkerVersion==='29C.1'?'verification/year-school-29c.test.ts':profile.checkerVersion==='29B.2'?'verification/dvosati-grading.test.ts':profile.kind==='annual-third'?'verification/year-school-29b.test.ts':profile.kind==='optional-trial'?'verification/optional-measurements.test.ts':['layout-worksheet','block-worksheet','calendar-worksheet','aht-worksheet'].includes(profile.kind)?'verification/layout-block-worksheets.test.ts':profile.kind==='oled-worksheet'?'verification/oled-worksheet.test.ts':profile.kind==='loop-worksheet'?'verification/loop-worksheet.test.ts':profile.kind==='i2c-echo'?'verification/echo-worksheet.test.ts':profile.kind==='frame-worksheet'?'verification/frame-worksheet.test.ts':profile.checkerVersion?.startsWith('28E.')?'verification/dvosati.test.ts':profile.checkerVersion==='28D.1'?'verification/humidity.test.ts':profile.checkerVersion==='28C.1'?'verification/putanje-28c.test.ts':profile.kind==='grade4-station'?'verification/grade4-grading.test.ts':profile.kind==='plc-panel-r5'?'verification/plc-r5-school.test.ts':profile.kind==='plc-panel'?'verification/plc-school.test.ts':profile.kind==='collection'?'verification/collection-grading.test.ts':profile.id.startsWith('24P-')?'verification/school-input-reliability.test.ts':profile.id.startsWith('24O-')?'verification/school-introductory.test.ts':profile.id.startsWith('24N-')?'verification/school-levels.test.ts':profile.id.startsWith('24M-')?'verification/school-radio.test.ts':profile.id.startsWith('24L-')?'verification/school-optical.test.ts':profile.id.startsWith('24K-')?'verification/school-storage.test.ts':profile.id.startsWith('24J-')?'verification/school-touch.test.ts':profile.id.startsWith('24I-')?'verification/school-environment.test.ts':profile.id.startsWith('24H-')?'verification/school-displays.test.ts':profile.id.startsWith('24G-')?'verification/school-steppers.test.ts':profile.id.startsWith('24F-')?'verification/school-actuators.test.ts':profile.id.startsWith('24E-')?'verification/school-events.test.ts':profile.id.startsWith('24D-')?'verification/school-sensors.test.ts':profile.id.startsWith('24C-')?'verification/school-analog.test.ts':profile.id.startsWith('24B-')?'verification/school-contract.test.ts':profile.id.startsWith('23E-')?'verification/school-grading.test.ts':'verification/school-grading-expanded.test.ts'}:
    {status:'unsupported' as const,profileId:null,checkerVersion:null,title:null,instructions:null,criteria:[],maxPoints:null,
    reason:taskKey.startsWith('izborni/')?'Nastavnik pregledava program, trag i Word s učeničkim opažanjima.':target==='s3-cpp'?'Službeni provjeravač još nema adapter za ESP32-S3 C++.':
      'Ova varijanta još nema objavljenu funkcionalnu provjeru za odabrani cilj.',
    requirement:'Simulator i pripremni kriteriji ostaju dostupni. Službeni bodovi nisu dodijeljeni.',evidence:null};
}

export function gradingCoverage(sourceVersion:string){
  const rows=ursLessons.flatMap(base=>base.variants.flatMap(variant=>
    (Object.keys(ursTargets) as UrsTarget[]).filter(target=>variantAvailable(variant,target)).map(target=>{
      const lesson=teachingLesson(base,variant.id,URS_GUIDE_VERSION);
      const key=lesson.id+'/'+variant.id;
      if(!families[lesson.id])throw Error('Nedostaje obitelj bodovanja za temu '+lesson.id);
      const [family,familyTitle]=families[lesson.id];
      return {id:key+'/'+target,taskKey:key,code:worksheetFor('guided/'+key)!.code,
        lessonId:lesson.id,lessonTitle:lesson.title,variantId:variant.id,variantTitle:variant.title,
        target,targetTitle:ursTargets[target].label,family,familyTitle,goal:lesson.goal,
        preparationCriteria:lesson.criteria,change:lesson.change,fault:lesson.fault,expected:lesson.expected,
        grading:gradingSupport(key,target)};
    })));
  const introductory=lessons.map(l=>{
    const taskKey='intro/'+l.id,grading=gradingSupport(taskKey,'micropython');
    return {code:'UV'+l.number,lessonId:l.id,taskKey,title:l.title,target:'micropython',
      status:grading.status,maxPoints:grading.maxPoints,criteria:l.criteria,grading,
      reason:'Zaseban uvodni MicroPython zadatak sa školskim pokušajem i zaključavanjem. Lokalna provjera ne prenosi službene bodove.'};
  });
  const collections = [
    ...Object.entries(tracks).flatMap(([track,name])=>(['P0',...sequence(track as Track)] as (keyof typeof titles)[]).map(id=>({
      family:track,familyTitle:name,code:id,variantTitle:titles[id],targets:['micropython','s3-cpp']
    }))),
    ...Object.entries(tracks).flatMap(([family,familyTitle])=>forTrack(family).map(code=>({family,familyTitle,code,variantTitle:pilots[code].title,targets:['micropython','s3-cpp']}))),
    ...(['iot','us'] as const).flatMap(family=>thirdYear(family).filter(l=>Object.hasOwn(recipes,l.id)).map(l=>({family,familyTitle:tracks[family],code:l.id,variantTitle:l.title,targets:['micropython','s3-cpp']}))),
    ...labIds.map(id=>({family:'urs-lv',familyTitle:'URS laboratorijske vježbe',code:id,
      variantTitle:ursLabSheets[id].title,targets:[id==='LV16'?'micropython':'nano']})),
    ...(['iot2','us2'] as const).flatMap(path=>activeAssignableUnits(path).map(u=>({family:path,familyTitle:pathNames[path],code:u.id,variantTitle:u.title,targets:['postaja4']}))),
    ...projects.filter(p=>starterCodes[p.key]?.startsWith('OP-')).map(p=>({family:'izborni',familyTitle:'Izborni pokusi',code:starterCodes[p.key],
      variantTitle:worksheetFor(p.key)!.title,targets:p.targets})),
    ...course.map(l=>({family:'plc-r4',familyTitle:'PLC panel R4',code:l.id,variantTitle:l.title,targets:['plc-lad','plc-fbd']})),
    ...r5Course.map(l=>({family:'plc-r5',familyTitle:'PLC panel R5',code:l.id,variantTitle:l.title,targets:['plc-lad','plc-fbd']}))
  ].flatMap(({targets,...lesson})=>targets.map(target=>{
    const taskKey=stationKey(lesson.family,lesson.code),grading=gradingSupport(taskKey,target);
    return {...lesson,taskKey,target,lessonTitle:lesson.familyTitle,id:taskKey+'/'+target,
      targetTitle:target==='postaja4'?'Simulirana postaja · 4. razred':['plc-r4','plc-r5'].includes(lesson.family)?'PLC · '+target.slice(4).toUpperCase():lesson.code==='LV16'?'PLC · Structured Text':ursTargets[target as UrsTarget].label,
      preparationCriteria:lesson.family==='izborni'?[worksheetByCode(lesson.code)!.proof]:grading.criteria.map(c=>c.description),grading};
  }));
  const all=[...rows,...collections,...introductory];
  const totals={exercises:new Set(all.map(r=>r.taskKey)).size,combinations:all.length,supported:all.filter(r=>r.grading.status==='supported').length};
  return {format:'labosv2-grading-coverage',version:1,sourceVersion,totals,collections,
    introductorySummary:{total:introductory.length,supported:introductory.filter(l=>l.status==='supported').length,unsupported:introductory.filter(l=>l.status!=='supported').length},
    summary:{themes:ursLessons.length,variants:ursLessons.reduce((n,l)=>n+l.variants.length,0),
      combinations:rows.length,supported:rows.filter(r=>r.grading.status==='supported').length,
      unsupported:rows.filter(r=>r.grading.status==='unsupported').length,introductory:introductory.length},rows,introductory};
}

export function gradingCoverageCSV(coverage:ReturnType<typeof gradingCoverage>){
  const quote=(v:unknown)=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const header=['Skup','Tema','Varijanta','Cilj','Status','Rubrika','Najviše bodova','Kriteriji','Uvjet / ograničenje'];
  const rows=[...coverage.rows,...coverage.collections].map(r=>[['iot','us','urs-lv','plc-r4','plc-r5','iot2','us2','izborni'].includes(r.family)?r.familyTitle:'Zbirka URS',r.code+' · '+r.lessonTitle,r.variantTitle,r.targetTitle,
    r.grading.status==='supported'?'Podržano':'Nije podržano',r.grading.profileId,r.grading.maxPoints,
    r.grading.status==='supported'?r.grading.criteria.map(c=>c.description+' ('+c.maxPoints+')').join(' | '):
      r.preparationCriteria.join(' | '),r.grading.reason+' '+r.grading.requirement]);
  for(const l of coverage.introductory)rows.push(['Početne',l.code+' · '+l.title,'',l.target,l.status==='supported'?'Podržano':'Nije podržano',l.grading.profileId,l.maxPoints,l.grading.criteria.map(c=>c.description+' ('+c.maxPoints+')').join(' | '),l.reason+' '+l.grading.requirement] as any);
  return '\uFEFF'+[header,...rows].map(row=>row.map(quote).join(';')).join('\r\n')+'\r\n';
}
