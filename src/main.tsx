import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import App from "./app/App";
import "./app/style.css";
import "./app/workspace.css";
const params=new URLSearchParams(location.search);
const Grade4Entry=lazy(()=>import('./grade4/Workspace'));
const PlcEntry=lazy(()=>import('./plc/Workspace'));
createRoot(document.getElementById("root")!).render(params.has('plc')||params.has('plcTde')
  ? <Suspense fallback={<p>Otvaranje PLC panela…</p>}><PlcEntry/></Suspense> : params.has('putanja') ? <Suspense fallback={<p>Otvaranje nastavne putanje…</p>}><Grade4Entry/></Suspense> : <App />);
