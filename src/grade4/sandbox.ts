// The frame has an opaque origin. Pupil code runs in a disposable worker without
// a network connection or access to the application's storage and school session.
const bridge = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'"><script>
addEventListener('message', function init(e) {
  if (e.source !== parent || !e.ports[0]) return;
  removeEventListener('message',init);
  const p=e.ports[0]; const u=URL.createObjectURL(new Blob([e.data],{type:'text/javascript'}));
  const w=new Worker(u);const timer=setTimeout(()=>{w.terminate();URL.revokeObjectURL(u);},30000);
  w.onmessage=e=>{p.postMessage(e.data);clearTimeout(timer);w.terminate();URL.revokeObjectURL(u);};
  w.onerror=e=>p.postMessage({error:e.message||'Pogreška pri pokretanju programa.'});
  p.onmessage=e=>w.postMessage(e.data); p.postMessage({ready:true});
});<\/script>`;

export async function inSandbox<T>(script: string, job: unknown, timeout = 14000): Promise<T> {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = 'Izvođenje učeničkog programa';
  const channel = new MessageChannel();
  return new Promise<T>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      channel.port1.close();
      frame.remove();
    };
    const timer = setTimeout(() => {
      stop();
      reject(Error('Isteklo je vrijeme izvođenja. Provjeri petlje i ponovi pokus.'));
    }, timeout);
    channel.port1.onmessage = ({ data }) => {
      if (data?.ready) {
        channel.port1.postMessage(job);
        return;
      }
      stop();
      if (data?.error) reject(Error(data.error));
      else resolve(data.result as T);
    };
    frame.onload = () => frame.contentWindow?.postMessage(script, '*', [channel.port2]);
    frame.srcdoc = bridge;
    document.body.append(frame);
  });
}
