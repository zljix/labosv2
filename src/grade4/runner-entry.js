import { executeWeb } from './web-engine.js';
self.onmessage = async ({ data }) => {
  try {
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
