import {annualTopicTotals} from '../putanje/yearTotals';
import {strToU8,zipSync} from 'fflate';
import {exportZip} from '../project/archive';
import {parseProject} from '../project/model';

const cell=(v:unknown)=>{const s=v==null?'':String(v);return '"'+(/^[\s\uFEFF]*[=+\-@]/u.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s).replaceAll('"','""')+'"';};
export function topicCsv(report:any){
  const rows=annualTopicTotals(report.rows);
  const number=(n:number)=>n.toFixed(2).replace('.',',');
  const head=['Učenik','Putanja','Tema','Sati u planu','Vrednovani sati','Osvojeni bodovi','Dostupni bodovi vrednovanih sati','Maksimum cijele teme'];
  return '\uFEFF'+[head,...rows.map(r=>[r.student,r.track==='iot'?'Internet stvari 1':'Ugradbeni sustavi 1',r.topic,r.hours,r.gradedHours,
    r.gradedHours?number(r.points):'',number(r.available),10])].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
export function achievementCsv(report:any):string{
  const head=['Razred','Školska godina','Učenik','Korisničko ime','Dodjela','Vježba','Inačica','Cilj','Status rada','Broj pokušaja','Trenutna revizija','Predaja','Vrednovana revizija','Automatski bodovi','Konačni bodovi','Maksimum','Izvor bodova','Stanje provjere','Korekcija – autor','Korekcija – razlog','Korekcija – vrijeme','Odabir predaje – razlog','Zaključano UTC','Vrijeme izvještaja UTC','Ocjena'];
  const stations=report.rows.some((r:any)=>r.assessment.grading.profileId?.startsWith('29D-'));
  if(stations)head.push('Mjerna tablica · automatski (2)','Izračun · automatski (2)','Praktična izvedba · nastavnik (4)','Tumačenje · nastavnik (2)');
  const rows=report.rows.map((r:any)=>{const a=r.assessment,g=a.grading,c=g.teacherReview;return [report.class.name,report.class.schoolYear,r.student.displayName,r.student.username,r.assignment.id,r.assignment.code+' · '+r.assignment.title,r.assignment.version,r.assignment.target,r.status,r.currentAttempt?.number??0,r.currentAttempt?.revision,r.submission?.id,r.submission?.revision,g.automaticPoints??g.points,a.points,a.maxPoints,a.source,g.status,c?.author.displayName,c?.reason,c?.createdAt,r.selection?.reason,r.submission?.submittedAt,report.serverTime,a.grade,...(stations?[g.report?.criteria?.find((x:any)=>x.id==='mjerenja')?.points,g.report?.criteria?.find((x:any)=>x.id==='izracun')?.points,c?.stationScores?.izvedba,c?.stationScores?.tumacenje]:[])];});
  return '\uFEFF'+[head,...rows].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
// Only JSON obtained through the authenticated snapshot API enters this ZIP.
// External names never become paths. Both radio nodes and initial media are
// retained by the existing project archive implementation.
export function achievementProjects(report:any,works:any[]):Uint8Array{
  const entries:Record<string,Uint8Array>={'evidencija.csv':strToU8(achievementCsv(report)),'evidencija.json':strToU8(JSON.stringify(report,null,2))};
  const index=works.map(w=>({attemptId:w.attempt.id,studentId:w.student.id,revision:w.snapshot.revision,contentHash:w.snapshot.contentHash,path:`radovi/pokusaj-${w.attempt.id}-r${w.snapshot.revision}.zip`}));
  if(new Set(index.map(i=>i.path)).size!==index.length)throw Error('Izvoz sadrži dvostruku snimku.');
  index.forEach((i,n)=>{entries[i.path]=exportZip(parseProject(works[n].snapshot.project));});
  entries['snimke.json']=strToU8(JSON.stringify(index,null,2));
  return zipSync(entries,{level:6});
}
