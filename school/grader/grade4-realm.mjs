import { createContext, Script } from 'node:vm';
import script from 'virtual:school-grade4-guest';

// The outer Linux sandbox owns time, process and memory limits. The inner
// JS realm has no host objects. Only JSON text crosses the boundary.
export class StudentError extends Error {}
export class LimitError extends Error {}
const initialize = new Script(script);
const safeError = `e => { try { return String(e?.message || e).slice(0,320); } catch { return "Pogreška učeničkog programa."; } }`;
function evaluate(context, program) {
  try {
    return (typeof program === 'string' ? new Script(program) : program).runInContext(context, {
      timeout: 2400,
    });
  } catch (e) {
    if (e?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT')
      throw new LimitError('Isteklo je vrijeme izvođenja programa.');
    throw Error('Nije moguće pokrenuti izoliranu postaju.');
  }
}
function context() {
  const ctx = createContext(Object.create(null), {
    microtaskMode: 'afterEvaluate',
    codeGeneration: { strings: true, wasm: false },
  });
  evaluate(ctx, 'globalThis.self=globalThis; globalThis.window=globalThis;');
  return ctx;
}
function decode(value, limit) {
  if (typeof value !== 'string' || value.length > limit)
    throw new LimitError('Izlaz programa prelazi dopuštenu veličinu.');
  let message;
  try {
    message = JSON.parse(value);
  } catch {
    throw new StudentError('Izlaz programa mora biti zapisiv u JSON.');
  }
  if ('error' in message) throw new StudentError(String(message.error).slice(0, 320));
  return message.data;
}
export function runSteps(source, inputs) {
  const ctx = context();
  const code = `(() => { const stringify = JSON.stringify.bind(JSON); const errorText = ${safeError};
    try {
      const step = new Function('"use strict";\\n' + ${JSON.stringify(source)} + '\\nreturn korak;')();
      const state = {}, values = [];
      for (const input of ${JSON.stringify(inputs)}) {
        const value = step(input, state);
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Korak mora vratiti objekt.');
        const json = stringify(value);
        if (json.length > 10000) throw Error('Prevelik izlaz koraka.');
        values.push(JSON.parse(json));
      }
      return stringify({data:values});
    } catch (e) { return stringify({error:errorText(e)}); }
  })()`;
  return decode(evaluate(ctx, code), 350000);
}
export function webRealm() {
  const ctx = context();
  evaluate(ctx, initialize);
  // Trusted lexical bindings retain the output channel. Results, including any
  // student-returned errors, are copied as bounded strings inside the realm.
  evaluate(
    ctx,
    `const invokeStation = (() => {
    const fns = { execute: Grade4Guest.execute, inspect: Grade4Guest.inspect };
    const stringify=JSON.stringify.bind(JSON), errorText=${safeError};
    const then=Function.call.bind(Promise.prototype.then);
    let response;
    return (op, payload) => {
      if (!op) return response;
      response=undefined;
      then(fns[op](payload), v=>{ try { response=stringify({data:v}); } catch(e){ response=stringify({error:errorText(e)}); } },
        e=>{response=stringify({error:errorText(e)});});
    };
  })(); delete globalThis.Grade4Guest;`,
  );
  return (op, data) => {
    evaluate(ctx, 'invokeStation(' + JSON.stringify(op) + ',' + JSON.stringify(data) + ')');
    const result = evaluate(ctx, 'invokeStation()');
    if (result === undefined) throw new LimitError('Program nije završio asinkronu obradu.');
    return decode(result, 1500000);
  };
}
