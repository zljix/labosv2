import {rtcCalendar} from '../../public/rtc-ds1302.mjs';
import type {SimulationFrame} from '../circuit/compile';

export const calendarCriteria=[
  {id:'postavljanje',description:'Za oba pokusa postavi 28. veljače u 23:59:58 i očitaj isti datum prije ponoći.',maxPoints:2},
  {id:'2023',description:'Pročitaj prijelaz s 28. veljače na 1. ožujka 2023.',maxPoints:4},
  {id:'2024',description:'Pročitaj prijelaz s 28. na 29. veljače 2024.',maxPoints:4},
];
export interface CalendarEvidence {setup:number[];before:number[];crossed:number[];rows:string[]}
export function calendarScores(e:CalendarEvidence){
  return [e.before.length===2,e.crossed.includes(2023),e.crossed.includes(2024)];
}
export function trackCalendar(id:string){
  const evidence:CalendarEvidence={setup:[],before:[],crossed:[],rows:[]};
  let active=0,observedBefore=false,last=-1,previousMs=0,previousEpoch=0;
  return {evidence,observe(frame:SimulationFrame){
    const rtc=frame.rtcDevices?.[id];if(!rtc?.mainPower)return false;
    let changed=false;
    for(const t of rtc.transfers??[]){
      if(t.timeUs<=last)continue;last=t.timeUs;
      if(t.operation==='write'&&t.accepted&&t.command>=0x80&&t.command<=0xbe&&t.command!==0x8e){
        active=0;observedBefore=false;
        if(t.command!==0xbe||t.bytes.length!==8||t.bytes[0]&128)continue;
        const d=rtcCalendar(t.bytes);
        if(d.valid&&[2023,2024].includes(d.year)&&d.month===2&&d.date===28&&d.hour===23&&d.minute===59&&d.second===58){
          active=d.year;if(!evidence.setup.includes(active))evidence.setup.push(active);
        }
      }
      if(!active||t.operation!=='read'||t.command!==0xbf||t.bytes.length!==8)continue;
      const d=rtcCalendar(t.bytes);if(!d.valid||d.year!==active)continue;
      const before=d.month===2&&d.date===28&&d.hour===23&&d.minute===59&&d.second>=58;
      const after=d.hour===0&&d.minute===0&&d.second<=3&&(active===2023?d.month===3&&d.date===1:d.month===2&&d.date===29);
      if(before){observedBefore=true;previousMs=t.timeUs/1000;previousEpoch=d.epoch;}
      const rollover=observedBefore&&after&&Math.abs((t.timeUs/1000-previousMs)-(d.epoch-previousEpoch))<1050;
      const list=before?evidence.before:rollover?evidence.crossed:undefined;
      if(list&&!list.includes(active)){
        list.push(active);evidence.rows.push((t.timeUs/1000).toFixed(0)+' ms · R 0xBF · '+new Date(d.epoch).toISOString().slice(0,19).replace('T',' '));changed=true;
      }
    }
    return changed;
  }};
}
