import { loadMicroPython } from './runtime/micropython.mjs';
import { createHost, observeFramePair } from './host.mjs';

import { observeLoopOutput } from './loop-worksheet.mjs';
import { observeEchoBus } from './i2c-worksheet.mjs';

let active = false;
let host, sampleTimer;
let session = 0;
let consoleChunk = '';
let dropped = 0;
let flushScheduled = false;
const decoder = new TextDecoder();
function send(data) { postMessage({ ...data, session }); }
function flushConsole() {
  flushScheduled = false;
  if (consoleChunk) send({ type: 'console', text: consoleChunk });
  if (dropped) send({ type: 'console', text: `\n[Ogranicen ispis: preskoceno ${dropped} bajtova]\n` });
  consoleChunk = '';
  dropped = 0;
}
function stdout(bytes) {
  if (consoleChunk.length < 8192) consoleChunk += decoder.decode(bytes, { stream: true });
  else dropped += bytes.length;
  if (!flushScheduled) { flushScheduled = true; setTimeout(flushConsole, 50); }
}

self.onmessage = async ({ data }) => {
  if (data.type === 'input') {
    if (data.endWorksheetClock) clearInterval(sampleTimer);
    else host?.input(data);
    return;
  }
  if (data.type !== 'run' || active) return;
  active = true;
  session = data.session;
  let echo, loop;
  try {
    // A polling quadrature decoder must see each simulated edge even when a
    // background browser delays worker timers. Python sleeps advance the clock
    // by their declared duration. Yield to incoming inputs at least every 10 ms.
    let encoderUs = 0;
    const preciseEncoder = data.config?.measureEncoder === true;
    host = createHost(send, preciseEncoder ? { ...data.config, nowUs: () => encoderUs } : data.config);
    if (preciseEncoder) {
      let nextYield = 0;
      host.scheduleSleep = (resume, ms) => {
        const elapsed = Math.max(0.05, ms);
        encoderUs += 1000 * elapsed;
        if (encoderUs < nextYield) { queueMicrotask(resume); return; }
        nextYield = encoderUs + 10000;
        setTimeout(resume, Math.min(100, Math.max(10, elapsed)));
      };
    }
    if (data.config?.loopWorksheet) loop = observeLoopOutput(host, text => send({type:'loopFirstLine',text}));
    if (data.config?.echoWorksheet) echo = observeEchoBus(host);
    const frames = data.config?.frameWorksheet ? observeFramePair(host) : undefined;
    const mp = await loadMicroPython({
      heapsize: 4 * 1024 * 1024,
      pystack: 16384,
      stdout: loop ? bytes => { loop.output(bytes); stdout(bytes); } : stdout, stderr: stdout, linebuffer: false,
    });
    mp._module.labHost = host;
    mp.FS.writeFile('/machine.py', data.machine);
    const files = data.files ?? {};
    if (Object.keys(files).length > 64) throw new Error('Previše datoteka.');
    let total = 0;
    for (const [path, content] of Object.entries(files)) {
      if (!/^(?:[A-Za-z_][A-Za-z0-9_-]*\/)*[A-Za-z_][A-Za-z0-9_-]*\.(py|txt|md|json)$/.test(path) || path.length > 100 || path.split('/').some(p => ['machine.py','_lab.py','project.json'].includes(p.toLowerCase())) || typeof content !== 'string') throw new Error('Nedopuštena datoteka.');
      const size = new TextEncoder().encode(content).length;
      total += size;
      if (size > 131072 || total > 1048576) throw new Error('Projekt je prevelik.');
      const parts = path.split('/'); parts.pop(); let directory = '';
      for (const part of parts) { directory += '/' + part; if (!mp.FS.analyzePath(directory).exists) mp.FS.mkdir(directory); }
      mp.FS.writeFile('/' + path, content);
    }
    mp.FS.writeFile('/main.py', data.code);
    send({ type: 'ready' });
    if (data.config?.worksheetClock) sampleTimer = setInterval(() => host.flush(), 35);
    host.flush();
    await mp.runPython("exec(compile(open('/main.py').read(), 'main.py', 'exec'))");
    host.flush();
    flushConsole();
    if (loop) send({type:'loopResult', result:loop.finish(true)});
    if (echo) send({type:'echoWorksheet', result:echo()});
    if (frames) send({ type: 'worksheetFrames', frames });
    send({ type: 'done' });
  } catch (error) {
    if (echo) send({type:'echoWorksheet', result:echo(false)});
    host?.flush();
    flushConsole();
    send({ type: 'error', message: String(error?.message ?? error).slice(0, 8192) });
  } finally {
    clearInterval(sampleTimer);
  }
};
