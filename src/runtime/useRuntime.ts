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
  const sdMemory=useRef(new SDSessionMemory());
  const rtcMemory=useRef(new RTCSessionMemory());
  const session = useRef<RuntimeHandle>(undefined), launch = useRef(0), machine = useRef(""), pressed = useRef(false);
  const append = (text: string) => setConsole((p) => (p + text).slice(-24000));
  function stop(keepResults = false) {
    ++launch.current;
    void session.current?.stop(); session.current = undefined;
    setHttpBusy(false);setState("stopped"); if(!keepResults){setSimulation(undefined);setHttp(undefined);setMqtt(undefined);setStation(undefined);}setLiveInputs({});
  }
  async function run(p: Project, reset = false, offlineArtifact?: unknown) {
    const ticket = ++launch.current;
    void session.current?.stop(); session.current = undefined;
    if (reset) { pressed.current = false; setButton(false); }
    setHttp(undefined);setMqtt(undefined);setStation(undefined);setHttpBusy(false);
    runSource.current=undefined;runInputs.current={};
    setState("loading");setConsole("");setLed(false);setFrame([]);setOledEvidence(undefined);setWorksheetFrames(undefined);setEchoResult(undefined);setSimulation(undefined);setLiveInputs({});setRunRevision(p.revision);setRunProjectId(p.id);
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
      const observe=(event:any)=>{
        if(ticket!==launch.current)return;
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
        input:{button:pressed.current,powered:p.settings.powered,swapped:p.settings.swapped},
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
  return {state,oledEvidence,echoResult,worksheetFrames,stopBoard,http,mqtt,station,httpBusy,network:(action:Action|MqttAction|StationAction)=>{if(session.current instanceof HttpSession){if(action.kind==='next')setHttpBusy(true);session.current.input({http:action});}},runSource:runSource.current,runInputs:runInputs.current,busy:state === "loading" || state === "running",consoleText,led,button,frame,simulation,liveInputs,runProjectId,runRevision,run,stop,toggleButton,input,sendSerial:(serial:string)=>session.current?.input({serial}),clear:()=>setConsole("")};
}
