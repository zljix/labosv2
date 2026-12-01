import type {Project} from '../src/project/model';
export function completeOptional(p:Project,code:string){
  const main=p.files['main.py'];
  if(code==='OP-01')p.files['main.py']=main.split('tft.fill(')[0]+
    'tft.fill(0x001f)\nsleep_ms(500)\ntft.fill_rect(20,30,8,6,0x07e0)\nsleep_ms(500)\ntft.fill_rect(20,30,16,6,0xf800)\nsleep_ms(500)\n';
  if(code==='OP-02')p.files['main.py']=main.split('tft.fill(0)')[0]+
    'tft.fill(0)\nwhile True:\n    t,p = sensor.read()\n    tft.fill_rect(17,98,40,8,0)\n    tft.fill_rect(20+round(p/100)-980,100,3,3,0xffe0)\n    sleep_ms(500)\n';
  if(code==='OP-03')p.files['main.py']=main.split('broj = -3')[0]+
    'for n in (0,-1,9999,10000):\n    try:\n        prikaz.number(n)\n    except ValueError:\n        prikaz.segments(bytes([64]*4))\n    sleep_ms(500)\n';
  if(code==='OP-04')p.files['main.py']=main.replace('prikaz.number(1234, colon=True)','prikaz.number(8)');
  return p;
}
export function completeAvrOptional(p:Project,code:string) {
  const file='main.ino',main=p.files[file];
  if(code==='OP-01')p.files[file]=main.split('tft.fillScreen')[0]+
    'tft.fillScreen(0x001f); delay(500); tft.fillRect(20,30,8,6,0x07e0); delay(500); tft.fillRect(20,30,16,6,0xf800); }\nvoid loop(){delay(500);}\n';
  if(code==='OP-02')p.files[file]=main.split('tft.fillScreen')[0]+
    'tft.fillScreen(0); }\nvoid loop(){float t,p; if(sensor.read(t,p)){tft.fillRect(17,98,40,8,0); tft.fillRect(20+lround(p/100)-980,100,3,3,0xffe0);} delay(500);}\n';
  if(code==='OP-03')p.files[file]=main.split('int broj')[0]+
    'void loop(){int numbers[]={0,-1,9999,10000}; uint8_t bars[]={64,64,64,64}; for(int n:numbers){if(!prikaz.number(n))prikaz.segments(bars); delay(500);}}\n';
  if(code==='OP-04')p.files[file]=main.replace('prikaz.number(1234, true)','prikaz.number(8)');
  return p;
}
