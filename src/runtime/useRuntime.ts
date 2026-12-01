import {optionalTrial,logFor,type TrialLog,type Sample} from '../radni-listovi/pokusi';
import {trackCalendar,type CalendarEvidence} from '../radni-listovi/calendarCheck';
import {trackLayout,type LayoutEvidence} from '../radni-listovi/layoutCheck';
import {trackBlocks,type BlockRun} from '../radni-listovi/blockCheck';
import {trackAht} from '../radni-listovi/ahtWorksheet.js';
import {trackOled,type OledEvidence} from '../radni-listovi/oledCheck';
import {OFFLINE_AVR,offlineInput} from './offlineAvr';
import {validateResult} from '../../prototypes/avr-offline/compiler.mjs';
import {projectWithBuild} from './arduinoBuild';
import {SDSessionMemory} from './sdState';
import {RTCSessionMemory} from './rtcState';
import { useEffect, useRef, useState } from "react";
import {prepareRun,startMicroPython,type RuntimeHandle} from "./adapter";
import { type SimulationFrame } from "../circuit/compile";
import type { Project } from "../project/model";
import type {LiveInput} from "../circuit/model";
import {runtimeAsset} from '../platform/assets';
import {AVRSession} from './avrSession';
import {AVR_TARGETS} from '../../public/avr-contract.mjs';
import {buildFile,validateArtifact,memoryDescription} from '../../public/arduino-contract.mjs';
import {S3Session} from './s3Session';
import {stationExercise,type StationView,type StationAction} from '../network/stationLab';
import {isMqttProject, type MqttView, type MqttAction} from '../network/mqttLab';
import {HttpSession} from '../network/httpSession';
import {isHttpProject, type Action, type HttpView} from '../network/httpLab';
export type EchoResult = ReturnType<ReturnType<typeof import('../../public/i2c-worksheet.mjs').observeEchoBus>>;
export function useRuntime() {
  const [state, setState] = useState("idle"),
    [consoleText, setConsole] = useState(""),
    [led, setLed] = useState(false),
    [button, setButton] = useState(false),
    [trialLog,setTrialLog]=useState<TrialLog>(),
    [calendarEvidence,setCalendarEvidence]=useState<CalendarEvidence>(),
    [layoutEvidence,setLayoutEvidence]=useState<LayoutEvidence>(),
    [blockRun,setBlockRun]=useState<BlockRun>(),
    [ahtEvidence,setAhtEvidence]=useState<any>(),
    [oledEvidence,setOledEvidence]=useState<OledEvidence>(),
    [echoResult,setEchoResult] = useState<EchoResult>(),
    [worksheetFrames,setWorksheetFrames] = useState<number[][]>(),
    [frame, setFrame] = useState<number[]>([]),
    [simulation, setSimulation] = useState<SimulationFrame>(),
    [liveInputs, setLiveInputs] = useState<Record<string, LiveInput>>({}),
    [runProjectId,setRunProjectId] = useState<string>(),
    [runRevision, setRunRevision] = useState<number>();
  const [station,setStation]=useState<StationView>();
  const [mqtt,setMqtt]=useState<MqttView>();
  const [http,setHttp]=useState<HttpView>(), [httpBusy,setHttpBusy]=useState(false);
  const runSource=useRef<Project|undefined>(undefined);
  const runInputs=useRef<Record<string,LiveInput>>({});
  const firstBlockRun=useRef<{key:string;first:BlockRun['first']}>(undefined);
  const sdMemory=useRef(new SDSessionMemory());
  const rtcMemory=useRef(new RTCSessionMemory());
  const session = useRef<RuntimeHandle>(undefined), launch = useRef(0), machine = useRef(""), pressed = useRef(false);
  const append = (text: string) => setConsole((p) => (p + text).slice(-24000));
  function stop(keepResults = false) {
    ++launch.current;
    void session.current?.stop(); session.current = undefined;
    setHttpBusy(false);setState("stopped"); if(!keepResults){setSimulation(undefined);setHttp(undefined);setMqtt(undefined);setStation(undefined);}setLiveInputs({});
  }
  async function run(p: Project, reset = false, offlineArtifact?: unknown,trialCode?:string) {
    const ticket = ++launch.current;
    void session.current?.stop(); session.current = undefined;
    if (reset) { pressed.current = false; setButton(false); }
    setHttp(undefined);setMqtt(undefined);setStation(undefined);setHttpBusy(false);
    runSource.current=undefined;runInputs.current={};
    setState("loading");setConsole("");setLed(false);setFrame([]);setOledEvidence(undefined);setAhtEvidence(undefined);setLayoutEvidence(undefined);setTrialLog(undefined);setCalendarEvidence(undefined);setBlockRun(undefined);setWorksheetFrames(undefined);setEchoResult(undefined);setSimulation(undefined);setLiveInputs({});setRunRevision(p.revision);setRunProjectId(p.id);
    try {
      const prototype=offlineArtifact!==undefined;
      if(prototype&&!OFFLINE_AVR)throw Error('Offline prototip nije uključen u ovoj izgradnji.');
      if(OFFLINE_AVR&&prototype)await validateResult(offlineInput(p),offlineArtifact);
      const ready=OFFLINE_AVR&&prototype?p:await projectWithBuild(p);
      if(ticket!==launch.current)return;
      const snapshot = prepareRun(ready);
      runSource.current=ready;
      runInputs.current={...rtcMemory.current.prepare(p,snapshot.circuit),...sdMemory.current.prepare(p,snapshot.circuit)};
      setLiveInputs(runInputs.current);
      const panel=snapshot.circuit?.i2cDevices.find(d=>d.kind==='ssd1306');
      const oled=panel && (ready.files['radni-list-izvor.txt']==='example/oled' || ready.settings.example==='avr-oled')?trackOled(panel.id):undefined;
      const ahtDevice=snapshot.circuit?.i2cDevices.find(d=>d.kind==='aht10');
      const aht=ahtDevice && ready.settings.example==='avr-aht10' ? trackAht(ahtDevice.id):undefined;
      const measured=trialCode&&snapshot.circuit?optionalTrial(trialCode,snapshot.circuit):undefined;
      if(trialCode&&!measured)throw Error('Za mjerni slijed provjeri ima li sklop sve dijelove iz radnog lista.');
      const worksheetClock=measured && (trialCode==='OP-03'||trialCode==='OP-04'||trialCode==='OP-06');
      let phase=0,phaseStart:number|undefined,lineBuffer='';
      let lines:string[]=[];
      const samples:Sample[]=[];
      const applyPhase=()=>{
        for(const stimulus of measured!.stages[phase].inputs)session.current?.input({...stimulus});
      };
      function finishPhase(){
        samples.push(measured!.finish(phase,lines));
        setTrialLog(logFor(trialCode!,measured!,samples));
        phase++;lines=[];lineBuffer='';
        if(phase<measured!.stages.length)applyPhase();
        else if(worksheetClock)session.current?.input({endWorksheetClock:true});
      }
      const rtc=snapshot.circuit?.rtcDevices[0];
      const calendar=rtc && ready.settings.example.endsWith('-rtcSet')?trackCalendar(rtc.id):undefined;
      const layout=panel && ready.settings.example==='s3-oled64'?trackLayout(panel.id):undefined;
      const sd=snapshot.circuit?.spiDevices.find(d=>d.kind==='microSD');
      const blockKey=sd?JSON.stringify([ready.id,ready.files[ready.entryFile],Object.entries(ready.files).filter(([k])=>/\.(?:py|ino|h|cpp)$/.test(k)),ready.circuit]):'';
      const earlier=firstBlockRun.current?.key===blockKey?firstBlockRun.current.first:undefined;
      const blocks=sd && (ready.files['radni-list-izvor.txt']==='example/sdBlocks'||ready.settings.example.endsWith('-sdBlocks'))?trackBlocks(sd.id,sd.sdState,!!earlier):undefined;
      if(!blocks || !earlier)firstBlockRun.current=undefined;
      const observe=(event:any)=>{
        if(ticket!==launch.current)return;
        if(aht && (event.type==='simulation' ? aht.observe(event) : event.type==='console' && aht.consoleChunk(event.text)))setAhtEvidence({...aht.evidence});
        if(measured && phase<measured.stages.length){
          if(event.type==='ready'){applyPhase();phaseStart=0;setTrialLog(logFor(trialCode!,measured,samples));}
          if(event.type==='console'){
            const chunks=(lineBuffer+event.text).slice(-18000).split('\n');lineBuffer=chunks.pop()??'';
            lines.push(...chunks);if(lines.length>512)lines=lines.slice(-512);
          }
          if(event.type==='simulation'&&phaseStart!==undefined){
            measured.observe(event);
            if(event.timeMs-phaseStart>=measured.duration){finishPhase();phaseStart=event.timeMs;}
          }
          if(event.type==='done'&&measured.stages.length===1)finishPhase();
        }
        if(event.type==='simulation'){
          if(calendar?.observe(event))setCalendarEvidence({...calendar.evidence,rows:[...calendar.evidence.rows]});
          if(layout?.observe(event))setLayoutEvidence({...layout.evidence});
          if(blocks?.observe(event)){
            const e={...blocks.evidence,rows:[...blocks.evidence.rows]};
            setBlockRun(earlier?{first:earlier,second:e}:{first:e});
            if(!earlier)firstBlockRun.current=e.verified&&!e.unexpectedWrite?{key:blockKey,first:e}:undefined;
          }
        }
        if(event.type==='station'){setStation(event.view);setHttpBusy(event.busy);}
        if(event.type==='mqtt'){setMqtt(event.view);setHttpBusy(event.busy);}
        if(event.type==='http'){setHttp(event.view);setHttpBusy(event.busy);}
        if(event.type==='ready')setState('running');
        if(event.type==='console')append(event.text);
        if(event.type==='pins')setLed(!!event.pins[4]);
        if(event.type==='echoWorksheet')setEchoResult(event.result);
        if(event.type==='worksheetFrames')setWorksheetFrames(event.frames);
        if(event.type==='frame')setFrame(event.bytes);
        if(event.type==='simulation'){if(oled?.observe(event))setOledEvidence({...oled.evidence});rtcMemory.current.observe(event);sdMemory.current.observe(event);setSimulation(event);}
        if(event.type==='done')setState('done');
        if(event.type==='error'){append(event.message+'\n');setState('error');void session.current?.stop();}
      };
      if(isHttpProject(snapshot.project) || isMqttProject(snapshot.project) || stationExercise(snapshot.project)){
        const raw=snapshot.project.files[buildFile(snapshot.project)];
        const artifact=snapshot.project.language==='arduino-cpp' ? await validateArtifact(snapshot.project,JSON.parse(raw||'null')) : undefined;
        if(ticket===launch.current) session.current=new HttpSession(snapshot.project,artifact,observe);
        return;
      }
      if(snapshot.project.language==='arduino-cpp'){
        if(OFFLINE_AVR&&prototype){
          const artifact=await validateResult(offlineInput(snapshot.project),offlineArtifact);
          if(ticket!==launch.current)return;
          append(`Offline AVR prototip · Flash ${artifact.flashBytes} B · statički SRAM ${artifact.staticRamBytes} B\n`);
          session.current=new AVRSession(()=>new Worker(new URL('./avrWorker.ts',import.meta.url),{type:'module'}),artifact.hex,snapshot.circuit!,AVR_TARGETS[snapshot.project.board.id as keyof typeof AVR_TARGETS].adc,observe,artifact.staticRamBytes,true);
          return;
        }
        const raw=snapshot.project.files[buildFile(snapshot.project)];
        if(!raw)throw Error('Najprije prevedi program gumbom Prevedi ili otvori provjereni Arduino primjer.');
        const artifact=await validateArtifact(snapshot.project,JSON.parse(raw));
        if(ticket!==launch.current)return;
        append(`${snapshot.project.runtimeProfile.id==='arduino-s3-wasm'?'ESP32-S3 funkcionalni WASM':'AVR'} · ${memoryDescription(artifact)}\n`);
        if(snapshot.project.runtimeProfile.id==='arduino-s3-wasm'){session.current=new S3Session(()=>new Worker(runtimeAsset('s3-worker.mjs'),{type:'module'}),snapshot.project,artifact,snapshot.circuit!,observe);return;}
        session.current=new AVRSession(()=>new Worker(new URL('./avrWorker.ts',import.meta.url),{type:'module'}),artifact.hex,snapshot.circuit!,AVR_TARGETS[snapshot.project.board.id as keyof typeof AVR_TARGETS].adc,observe,artifact.staticRamBytes);
        return;
      }
      if (!machine.current) {
        const r = await fetch(runtimeAsset('machine.py'),{cache:"no-store"});
        if (!r.ok) throw Error("Ne mogu učitati MicroPython prilagodbu.");
        machine.current = await r.text();
      }
      if (ticket !== launch.current) return;
      session.current = startMicroPython(snapshot, {
        factory:() => new Worker(runtimeAsset('worker.mjs'), { type: "module" }), machine:machine.current,
        input:{worksheetClock:!!worksheetClock,measureEncoder:trialCode==='OP-06',button:pressed.current,powered:p.settings.powered,swapped:p.settings.swapped},
        onEvent:observe,
      });
    } catch (e) {
      if (ticket === launch.current) { append((e as Error).message + "\n");setState("error"); }
    }
  }
  function stopBoard() {
    if (session.current instanceof HttpSession && (http || mqtt || station) && !httpBusy) {
      session.current.input({http:{kind:'stop'}});
      setState('stopped');
    } else stop(true);
  }
  function toggleButton() {
    pressed.current = !pressed.current;setButton(pressed.current);session.current?.input({button:pressed.current});
  }
  function input(component: string, values: LiveInput) {
    if (!session.current || !["loading","running","done"].includes(state)) return;
    runInputs.current={...runInputs.current,[component]:{...runInputs.current[component],...values}};
    setLiveInputs(runInputs.current);
    session.current.input({component,...values});
  }
  useEffect(() => () => {++launch.current;void session.current?.stop();},[]);
  return {state,trialLog,calendarEvidence,layoutEvidence,blockRun,ahtEvidence,oledEvidence,echoResult,worksheetFrames,stopBoard,http,mqtt,station,httpBusy,network:(action:Action|MqttAction|StationAction)=>{if(session.current instanceof HttpSession){if(action.kind==='next')setHttpBusy(true);session.current.input({http:action});}},runSource:runSource.current,runInputs:runInputs.current,busy:state === "loading" || state === "running",consoleText,led,button,frame,simulation,liveInputs,runProjectId,runRevision,run,stop,toggleButton,input,sendSerial:(serial:string)=>session.current?.input({serial}),clear:()=>setConsole("")};
}
