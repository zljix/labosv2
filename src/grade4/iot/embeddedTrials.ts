import {line,type Row} from './definitions';
import cards from './embeddedCards.json';

export type EmbeddedId = keyof typeof cards;
export const isEmbeddedTrial = (id:string):id is EmbeddedId => Object.hasOwn(cards,id);

// A and B receive identical inputs. The independent set changes inputs while keeping the same rule.
export function embeddedTrial(id:EmbeddedId, rule:string, seed:number):Row[] {
  const card=cards[id];
  if (!card.choices.includes(rule)) throw Error('Nepoznato pravilo pokusa.');
  const changed=rule===card.choices[1];
  const rows:Row[]=[];
  const point=(name:string,input:unknown,actual:unknown,expected:unknown) =>
    rows.push(line(name,{ulaz:input,očekivano:expected},actual,expected,rows.length%2===0?1:2));
  switch(id){
    case 'U1.3':
      for(const volts of [0.5+seed/100,1.2,2.4]) for(const ref of [3.3,5]){
        const code=Math.round(volts*4095/ref);
        const estimate=code*(changed?ref:3.3)/4095;
        point('Odstupanje (mV)',{volts,ref,code},Math.round((estimate-volts)*1000),Math.round((code*ref/4095-volts)*1000));
      } break;
    case 'U1.4': {
      let output=0,expected=0;
      for(const target of [0,...Array(8).fill(255-seed),...Array(8).fill(0)]){
        const previous=output;
        const ramp=(v:number)=>v+Math.max(-32,Math.min(32,target-v));
        output=changed?ramp(output):target; expected=ramp(expected);
        point('PWM izlaz',{target,previous},output,expected);
      } break;
    }
    case 'U2.3':
      for(const duration of [599,600,601,450+seed]){
        for(const phase of ['pritisak','otpuštanje']){
          const decision=phase==='otpuštanje'?(duration>=600?'dugi':'kratki'):'čeka';
          point('Naredba',{duration,phase},!changed&&phase==='pritisak'?'kratki':decision,decision);
        }
      } break;
    case 'U3.3':
      for(const contactAt of [250+seed,500,700]) for(const ms of [0,contactAt<500?contactAt:499,500]){
        const contact=ms>=contactAt, expected=contact?'otvoreno':ms>=500?'zastoj':'čeka';
        point('Poruka vrata',{ms,servo:90,kontakt:contact},changed?expected:'otvoreno',expected);
      } break;
    case 'U3.4': {
      let deadline=0,expected=0,previous=false;
      for(const [ms,present] of [[0,1],[450+seed,1],[800,1],[900,0],[1000,1],[1800,0]]){
        if(present&&(!changed||!previous))deadline=ms+800;
        if(present&&!previous)expected=ms+800;
        point('Dozvola',{ms,kartica:present},ms<deadline,ms<expected);
        previous=Boolean(present);
      } break;
    }
    case 'U5.3':
      for(const minute of [479,480,959,960,600+seed]) for(const role of ['operater','gost']){
        const allowed=role==='operater'&&minute>=480&&minute<960;
        point('Otključavanje',{minute,role},changed?allowed:role==='operater',allowed);
      } break;
    case 'U6.4':
      for(const trust of [true,false]) for(const role of ['operater','čitatelj']) for(const action of (seed>0?['čitaj','uključi']:['uključi','čitaj'])){
        const allowed=trust&&(action==='čitaj'||role==='operater');
        point('Odluka',{trust,role,action},changed?allowed:trust&&action==='čitaj',allowed);
      } break;
    case 'U6.5': {
      let relay=false;
      for(const [i,role] of (seed>0?['čitatelj','operater']:['operater','čitatelj']).entries()){
        const before=relay,request='R'+(i+1+seed);
        if(role==='operater')relay=true;
        const full={request,razlog:role==='operater'?'ovlast':'odbijeno',prije:before,poslije:relay};
        point('Dnevnik zahtjeva',{ms:500,request,role},changed?full:{ms:500},full);
      } break;
    }
    case 'U7.2':
      for(const lux of [80+seed,150,300]){
        const sensor=changed?lux:lux+120;
        point('Pogreška (lx)',{ploha:lux,senzor:sensor},sensor-lux,0);
      } break;
    case 'U7.3':
      for(const arrival of [1+seed,101+seed,499]){
        const interval=changed?100:500;
        point('Kašnjenje (ms)',{dolazak:arrival,interval},Math.ceil(arrival/interval)*interval-arrival,Math.ceil(arrival/100)*100-arrival);
      } break;
    case 'U8.4': {
      let relay=false;
      for(const daylight of [80+seed,80+seed,80+seed,280,280]){
        const sensor:number=daylight+(relay&&!changed?180:0);
        relay=sensor<200;
        point('Svjetiljka',{danje:daylight,senzor:sensor},relay,daylight<200);
      } break;
    }
    case 'U8.5': {
      let deadline=0;
      for(const ms of [0,600+seed,1000,1599+seed,1600+seed]){
        const motion=ms===0||ms===600+seed;
        if(motion&&(changed||ms>=deadline))deadline=ms+1000;
        point('Relej',{ms,pokret:motion,rok:deadline},ms<deadline,ms<1600+seed);
      } break;
    }
    case 'U8.7':
      for(const present of [true,false])for(const ms of [999+seed,1000+seed]){
        const manual=ms<1000+seed;
        const automatic=present;
        point('Relej',{ms,lux:80,prisutan:present,ručno:manual},manual||(!changed||automatic),manual||automatic);
      } break;
    case 'U9.4':
      for(const duration of [10,20+seed,40]){
        const delay=changed?10:60;
        point('Energija (Wh)',{boravak_s:duration,odgoda_s:delay,snaga_W:36},(duration+delay)/100,(duration+10)/100);
        point('Boravak bez svjetla (s)',{boravak_s:duration},0,0);
      } break;
    case 'U9.5': {
      let light=false,stable=false,count=0,expected=0;
      for(const lux of [150,205+seed,195,205,195,240,160]){
        const next:boolean=changed?(light?lux<230:lux<180):lux<200;
        const desired:boolean=stable?lux<230:lux<180;
        if(next!==light)count++;
        if(desired!==stable)expected++;
        light=next;stable=desired;
        point('Broj prijelaza',{lux,svjetlo:light},count,expected);
        if(lux>=230||lux<180)point('Odziv od uzorkovanja (ciklusi)',{lux},light===stable?0:1,0);
      } break;
    }
    case 'U9.6': {
      const transfer=JSON.stringify({prostor:changed?'prodavaonica':'radionica',prag:changed?300:180});
      const restored=JSON.parse(transfer);
      for(const lux of [150+seed,250,300,340]){
        point('Relej nove smjene',{profil:restored.prostor,prag:restored.prag,lux},lux<restored.prag,lux<300);
      } break;
    }
    case 'PLC11':
      for(const active of [true,false,true]){
        const input=active&&changed, q=input, lamp=false;
        point('Sonda I',{START:active,ciklus:rows.length+seed},+input,+active);
        point('Sonda Q i lampica',{prekid:changed?'povrat H1':'ulaz I'},[+q,+lamp],[+active,0]);
      } break;
    case 'PLC13': {
      let count=0, expected=0, clock=0;
      for(const duration of [50+seed,299,300,650]){
        let counted=false;
        for(const elapsed of [...new Set([0,Math.min(299,duration),Math.min(300,duration),duration])]){
          if(!counted && (!changed || elapsed>=300)){count++;counted=true;}
          const correct=expected+(elapsed>=300?1:0);
          point('Brojač predmeta',{vrijeme_ms:clock+elapsed,prisutnost_ms:elapsed},count,correct);
        }
        if(duration>=300)expected++;
        clock+=duration+100;
      } break;
    }
    case 'PLC14': {
      let previous=0;
      for(const demand of [1,1,-1,-1,0,-1,1,1]){
        const desired=demand!==0&&previous===-demand?0:demand;
        const value=changed?desired:demand;
        point('Naprijed / natrag',{ciklus:rows.length+seed,način:demand===1?'RUČNO':'AUTO',zahtjev:demand},[+(value===1),+(value===-1)],[+(desired===1),+(desired===-1)]);
        previous=desired;
      } break;
    }
    case 'PLC15': {
      let lad=false,fbd=false;
      for(const [start,stop] of (seed>0?[[0,0],[1,1],[1,0],[0,1]]:[[1,0],[0,0],[1,1],[0,1]])){
        lad=Boolean((lad||start)&&!stop);
        fbd=changed?Boolean(!stop&&(start||fbd)):Boolean(start||(fbd&&!stop));
        point('LAD / FBD',{start,stop},[+lad,+fbd],[+lad,+lad]);
      } break;
    }
  }
  const errors=rows.filter(r=>!r.pass).length;
  return [line('Broj odstupanja','Usporedi svaki izlaz sa zadanim kriterijem.',errors),...rows];
}
