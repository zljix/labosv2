import {thirdYear,type ThirdTrack} from './plan';
interface Row {
  student:{id:number;displayName:string};
  assignment:{id:number;set?:string;code:string};
  assessment:{points:number|null;maxPoints:number|null};
  submission?:{id:number;submittedAt:string};
}
export function annualTopicTotals(rows:Row[]){
  const result:{student:string;studentId:number;track:ThirdTrack;topic:string;hours:number;gradedHours:number;points:number;available:number}[]=[];
  for(const track of ['iot','us'] as const){
    const lessons=thirdYear(track), ids=new Set(lessons.map(l=>l.id));
    const students=new Map<number,{name:string;work:Map<string,Row>}>();
    for(const row of rows){
      if(row.assignment.set!==track||!ids.has(row.assignment.code))continue;
      let student=students.get(row.student.id);
      if(!student){student={name:row.student.displayName,work:new Map()};students.set(row.student.id,student);}
      if(!row.submission)continue;
      const prior=student.work.get(row.assignment.code)?.submission;
      if(!prior||row.submission.submittedAt>prior.submittedAt||row.submission.submittedAt===prior.submittedAt&&row.submission.id>prior.id)
        student.work.set(row.assignment.code,row);
    }
    for(const [studentId,student] of students){
      const topics=new Map<string,{hours:number;gradedHours:number;sum:number}>();
      for(const l of lessons){
        const score=student.work.get(l.id)?.assessment;
        for(const topic of [l.first,l.second]){
          const t=topics.get(topic)??{hours:0,gradedHours:0,sum:0};t.hours++;
          if(score?.points!=null&&score.maxPoints!=null&&score.maxPoints>0){t.gradedHours++;t.sum+=score.points/score.maxPoints;}
          topics.set(topic,t);
        }
      }
      for(const [topic,t] of topics)result.push({student:student.name,studentId,track,topic,hours:t.hours,gradedHours:t.gradedHours,points:10*t.sum/t.hours,available:10*t.gradedHours/t.hours});
    }
  }
  return result;
}
