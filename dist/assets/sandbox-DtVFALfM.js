import{n as e}from"./rolldown-runtime-XKyaHtl9.js";var t=e({inSandbox:()=>r}),n=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'"><script>
addEventListener('message', function init(e) {
  if (e.source !== parent || !e.ports[0]) return;
  removeEventListener('message',init);
  const p=e.ports[0]; const u=URL.createObjectURL(new Blob([e.data],{type:'text/javascript'}));
  const w=new Worker(u);const timer=setTimeout(()=>{w.terminate();URL.revokeObjectURL(u);},30000);
  w.onmessage=e=>{p.postMessage(e.data);clearTimeout(timer);w.terminate();URL.revokeObjectURL(u);};
  w.onerror=e=>p.postMessage({error:e.message||'Pogreška pri pokretanju programa.'});
  p.onmessage=e=>w.postMessage(e.data); p.postMessage({ready:true});
});<\/script>`;async function r(e,t,r=14e3){let i=document.createElement(`iframe`);i.hidden=!0,i.setAttribute(`sandbox`,`allow-scripts`),i.title=`Izvođenje učeničkog programa`;let a=new MessageChannel;return new Promise((o,s)=>{let c=()=>{clearTimeout(l),a.port1.close(),i.remove()},l=setTimeout(()=>{c(),s(Error(`Isteklo je vrijeme izvođenja. Provjeri petlje i ponovi pokus.`))},r);a.port1.onmessage=({data:e})=>{e?.ready?a.port1.postMessage(t):(c(),e?.error?s(Error(e.error)):o(e.result))},i.onload=()=>i.contentWindow?.postMessage(e,`*`,[a.port2]),i.srcdoc=n,document.body.append(i)})}export{t as n,r as t};