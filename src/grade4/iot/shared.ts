import {line, type Row, type WorkshopId} from './definitions';

const rnd = (v:number) => Number(v.toFixed(2));
export function gestureStep(rule:string,pressed:boolean,wasInside:boolean,down:boolean,inside:boolean) {
  const beganInside=!pressed && down?inside:wasInside;
  const fire=rule==='Svaki uzorak u zoni'?down&&inside:
    rule==='Početak pritiska'?down&&!pressed&&inside:pressed&&!down&&beganInside&&inside;
  return {pressed:down,beganInside,fire};
}
export function runShared(id: WorkshopId, rule: string, seed: number): Row[] {
  const alternate = seed > 0;
  if (id === 'Z1.5') {
    const n = alternate ? 2 + seed % 4 : 4;
    const gestures = [Array(n).fill('u').concat('otpusti u'), ['u','u','izvan','otpusti izvan'], ['u','otpusti u','u','otpusti u']];
    const detail:Row[] = [];
    const counts = gestures.map((gesture,i) => {
      let pressed=false, beganInside=false, count=0;
      for (const [k,event] of gesture.entries()) {
        const down=!event.startsWith('otpusti'), inside=event.endsWith('u');
        const step=gestureStep(rule,pressed,beganInside,down,inside);
        const fire=step.fire;
        beganInside=step.beganInside;
        if(fire) count++;
        detail.push(line('Gesta '+(i+1)+' · '+(k+1),event,fire?'naredba':'bez naredbe'));
        pressed=down;
      }
      return count;
    });
    return [line('Naredbe pri držanju',gestures[0].join(' → '),counts[0],1,1),line('Otkazana gesta',gestures[1].join(' → '),counts[1],0,2),
      line('Dva kratka dodira','dva odvojena otpuštanja',counts[2],2,1),...detail];
  }
  if (id === 'Z2.4') {
    const offset=alternate ? 2+seed : 5;
    const impulses=[2,18], measured=[2+offset,18+offset], adjust=rule.startsWith('Oduzmi')?-offset:rule.startsWith('Dodaj')?offset:0;
    return [line('Razmak prvih impulsa (s)',[impulses[0],measured[0]],Math.abs(measured[0]+adjust-impulses[0]),0,1),
      line('Drugi impuls · zajednički sat (s)',[impulses[1],measured[1]],measured[1]+adjust,impulses[1],1),
      line('Vrhovi P1 / P2 (s)',[9,7+offset],[9,7+offset+adjust],[9,7],2),
      line('Izvorni satovi impulsa',[impulses,measured],[impulses,measured],[impulses,measured],2)];
  }
  if(id==='Z2.5') {
    const step=1+seed;
    const t=alternate ? [0,step,2*step,3*step] : [0,2,8,10], v=[20,32,20,20];
    const intervals=t.slice(1).map((end,i)=>v[i]>30?end-t[i]:0);
    const duration=intervals.reduce((a,b)=>a+b,0), ratio=100*duration/(t.at(-1)!-t[0]);
    return [line('Prikazani udio (%)',t.map((s,i)=>s+' s / '+v[i]+' °C'),rule==='Udio vremena'?rnd(ratio):25,rnd(ratio),1),
      line('Prekoračenje (s)',t,rule==='Udio vremena'?duration:v.filter(n=>n>30).length,duration,2),
      ...intervals.map((dt,i)=>line('Interval '+(i+1),t[i]+'–'+t[i+1]+' s; '+v[i]+' °C',dt+' s iznad praga'))];
  }
  if(id==='Z3.3') {
    const p=Number(rule);
    const samples:[string,number,string][] = [['uključi',alternate?.62+(seed%3)*.03:.65,'isključi'],['isključi',.80,'isključi'],['upit',.98,'nepoznato'],['uključi',alternate?.78:.76,'uključi'],['isključi',.49,'isključi'],['uključi',.93,'uključi']];
    if(alternate)samples.unshift(...samples.splice(4));
    let wrong=0,repeat=0,state=0;
    const rows=samples.map(([word,confidence,intent],i)=>{
      const known=word!=='upit', accepted=known&&confidence>=p;
      if(accepted){state=word==='uključi'?1:0; if(word!==intent) wrong++;}
      if(known&&word===intent&&!accepted) repeat++;
      const outcome=accepted?'izvršeno':known?'ponovi':'nepoznata naredba';
      return line('Prijepis '+(i+1),word+' / '+confidence+' / namjera '+intent,outcome+' · izlaz '+state);
    });
    return [line('Pogrešno izvršene naredbe','oznaka namjere uz svaki prijepis',wrong,0,1),line('Dobre vraćene na ponavljanje','šest prijepisa',repeat,2,1),
      line('Na granici 0,80','poznata naredba',rows[samples.findIndex(s=>s[1]===.8)].value,'izvršeno · izlaz 0',2),
      line('Nepoznata naredba','upit / 0,98',rows[samples.findIndex(s=>s[0]==='upit')].value,'nepoznata naredba · izlaz 0',2),...rows];
  }
  if(id==='Z3.4') {
    const delay=alternate?300+seed*70:1200;
    const sensor=[0,delay,null], wait=rule==='Potvrdi očitanjem senzora';
    const rows=sensor.map((at,i)=>line(['Uredan odziv','Odgođen odziv','Izostao odziv'][i],at===null?'nema očitanja':'senzor na '+at+' ms',
      wait ? at===null?'istek 2000 ms · zadnje stanje 0':'izvršeno '+at+' ms':'izvršeno 0 ms',at===null?'istek 2000 ms · zadnje stanje 0':'izvršeno '+at+' ms',i===2?2:1));
    return [line('Pogrešne potvrde','uredan, odgođen, izostao odziv',rows.filter(r=>!r.pass).length,0,1),
      line('Primitak naredbe','svaki slučaj','0 ms'),...rows];
  }
  if(id==='Z4.3') {
    const distances=alternate?[12,15,80,120+seed]:[10,20,60,90];
    const [range,cost]=rule==='Wi-Fi'?[80,18]:rule==='BLE'?[15,2]:[2000,9];
    const ok=distances.filter(d=>d<=range).length,total=distances.length*cost;
    return [line('Isporučeni paketi',distances.map(d=>d+' m'),ok,4,1),line('Ukupna energija (mJ)',distances.length+' pokušaja',total,36,2),
      line('Energija po isporuci (mJ)','ukupna energija / broj isporuka',ok?rnd(total/ok):'—',9,2),
      ...distances.map((d,i)=>line('Paket '+(i+1),d+' m', (d<=range?'isporučen':'izvan dosega')+' · '+cost+' mJ'))];
  }
  if(id==='Z5.5') {
    const suffix=alternate?String(seed):'';
    const x='U1'+suffix,y='U2'+suffix,z='U3'+suffix;
    const attempts=[['P1',x,27],['P1',y,30],['P1',x,27],['P1',z,27],['P2',x,27]];
    const history=new Map<string,number>(); const counts:number[]=[];
    const ids=attempts.map(([device,tag,v],i)=>{
      const key=rule==='Svaki pokušaj je nov'?String(i):rule==='Ista vrijednost'?String(v):device+'/'+tag;
      if(!history.has(key))history.set(key,history.size+1);
      counts.push(history.size);return history.get(key)!;
    });
    return [line('Retci poslije ponavljanja','prva potvrda izgubljena',counts[2],2,1),line('ID izvornog i ponovljenog zahtjeva',x,[ids[0],ids[2]],[1,1],1),
      line('ID nove oznake i drugog čvora',z+' / P2',ids.slice(3),[3,4],2),
      ...attempts.map((a,i)=>line('Slanje '+(i+1),a,'ID '+ids[i]+' · '+counts[i]+' redaka'))];
  }
  if(id==='Z5.6') {
    const old=alternate?10+seed:1, next=old+1;
    let client=old, bodies=0;
    const rows=[next,next].map((version,i)=>{
      const status=rule==='GET uz If-None-Match'&&client===version?304:200;
      if(status===200){bodies++;client=version;}
      return line('Ponovni GET '+(i+1),'B ima ETag '+(i?next:old),[status,status===304?'bez tijela':version,client],i?[304,'bez tijela',next]:[200,next,next],i?2:1);
    });
    return [line('Broj preuzetih tijela','dva ponovna GET-a',bodies,1,2),line('Početne kopije A / B','odvojeni klijenti',[old,old]),
      line('Kopije nakon izmjene u A','prije osvježavanja B',[next,old]),...rows];
  }
  const wet=alternate?[980,990,1740+seed]:[1010,1000,1900],dry=alternate?[2990,3000,3010]:[3010,3000,3020],raw=alternate?1990:2000;
  const estimate=(x:number[])=>rule==='Medijan'?[...x].sort((a,b)=>a-b)[1]:x.reduce((a,b)=>a+b)/x.length;
  const w=estimate(wet),d=estimate(dry),v=rnd(100*(d-raw)/(d-w)),err=rnd(Math.abs(v-50)),tag='P1-'+(seed+1);
  const payload=JSON.stringify({id:tag,vlaga:v,jedinica:'%'});
  const received=JSON.parse(payload);
  const remote=[received.id,received.vlaga+' '+received.jedinica];
  return [line('Apsolutna pogreška (postotni bodovi)',raw+' ADC / 50 %',err,Math.abs(err)<=2?err:0,1),
    line('Mokra referenca',wet,rnd(w)),line('Suha referenca',dry,rnd(d)),
    line('Čvor → preglednik',payload,remote,[tag,v+' %'],2)];
}
