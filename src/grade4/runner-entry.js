import {createHandover,openHandover,runData} from './iot/dataTrials';
import {verifyBook} from './iot/bookProof';
import {runBook} from './iot/bookTrials';
import { executeWeb } from './web-engine.js';
self.onmessage = async ({ data }) => {
  try {
    if(data.bookProof){self.postMessage({result:await verifyBook(data.bookProof.id,data.bookProof.work,executeWeb)});return;}
    if(data.handover==='export'||data.handover==='import'){
      const result=data.handover==='export'?await createHandover(data.source,0,executeWeb):await openHandover(data.packet,0,executeWeb);
      self.postMessage({result});return;
    }
    if (data.workshop || data.book) {
      const result=data.workshop ? await runData(data.workshop,data.source,data.seed,executeWeb) : await runBook(data.book, executeWeb);
      self.postMessage({result});
      return;
    }
    if (!data.actions) {
      self.postMessage({ result: await executeWeb(data) });
      return;
    }
    let bytes = data.bytes;
    const results = [];
    for (const action of data.actions) {
      const result = await executeWeb({ ...data, ...action, bytes });
      bytes = result.bytes;
      results.push({ response: result.response, tables: result.tables, migration: result.migration });
    }
    self.postMessage({ result: results });
  } catch (error) {
    self.postMessage({ error: String(error?.message ?? error) });
  }
};
