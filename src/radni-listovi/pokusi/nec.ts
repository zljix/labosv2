type Edge={timeUs:number;level:number};
// Independent envelope decoder. It consumes only the receiver's actual OUT
// transitions, including Timer2/LEDC carrier demodulation for a transmitter.
export function decodeNEC(trace:Edge[]){
  const result:any[]=[];
  const near=(n:number,want:number,tolerance:number)=>Math.abs(n-want)<=tolerance;
  for(let i=0;i+3<trace.length;i++){
    if(trace[i].level!==0||!near(trace[i+1].timeUs-trace[i].timeUs,9000,1100))continue;
    const start=trace[i].timeUs,gap=trace[i+2].timeUs-trace[i+1].timeUs;
    if(near(gap,2250,450)&&near(trace[i+3].timeUs-trace[i+2].timeUs,562.5,180)){
      result.push({timeUs:start,endUs:trace[i+3].timeUs,repeat:true});i+=3;continue;
    }
    if(!near(gap,4500,600)||i+67>=trace.length)continue;
    let raw=0,valid=true;
    for(let bit=0;bit<32;bit++){
      const j=i+2+bit*2,mark=trace[j+1].timeUs-trace[j].timeUs,space=trace[j+2].timeUs-trace[j+1].timeUs;
      if(!near(mark,562.5,180)){valid=false;break;}
      if(near(space,1687.5,280))raw|=1<<bit;else if(!near(space,562.5,180)){valid=false;break;}
    }
    if(!valid||!near(trace[i+67].timeUs-trace[i+66].timeUs,562.5,180))continue;
    const a=raw&255,ia=(raw>>>8)&255,command=(raw>>>16)&255,ic=(raw>>>24)&255;
    if((a^ia)!==255||(command^ic)!==255)continue;
    result.push({timeUs:start,endUs:trace[i+67].timeUs,address:a,command,repeat:false});i+=67;
  }
  return result;
}
