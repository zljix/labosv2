import type { RuntimeHandle } from '../runtime/adapter';
import type { Project } from '../project/model';
import {validStationAction} from './stationLab';
import { validMqttAction } from './mqttLab';
import { validAction } from './httpLab';

export class HttpSession implements RuntimeHandle {
  private worker = new Worker(new URL('./httpWorker.ts', import.meta.url), { type: 'module' });
  private timer?: ReturnType<typeof setTimeout>;
  constructor(project: Project, artifact: unknown, observe: (event: any) => void) {
    const fail = () => {
      this.stop();
      observe({
        type: 'error',
        message: 'Program nije završio razmjenu. Provjeri petlju i čekanje u kodu pa ponovno pokreni pokus.',
      });
    };
    const watch = () => {
      clearTimeout(this.timer);
      this.timer = setTimeout(fail, 30000);
    };
    this.worker.onmessage = ({ data }) => {
      if (['http', 'mqtt','station'].includes(data.type) && data.busy) watch();
      if (
        (['http', 'mqtt','station'].includes(data.type) && !data.busy) ||
        data.type === 'error' ||
        data.type === 'done'
      )
        clearTimeout(this.timer);
      observe(data);
    };
    this.worker.onerror = (e) => {
      this.stop();
      observe({ type: 'error', message: e.message || 'Nije moguće pokrenuti mrežnu vježbu.' });
    };
    watch();
    this.worker.postMessage({ type: 'run', project, artifact });
  }
  input(data: Record<string, unknown>) {
    const action = data.http ?? { kind: 'input', temperature: data.temperature, fault: data.oneWireFault };
    if (validAction(action) || validMqttAction(action) || validStationAction(action)) this.worker.postMessage({ action });
  }
  stop() {
    clearTimeout(this.timer);
    this.worker.terminate();
  }
}
