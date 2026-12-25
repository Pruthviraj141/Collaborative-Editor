import type { SmartPenAction, SmartPenRequest, SmartPenResponse } from "./smartPen.worker";
import type { SmartStroke } from "./smartPenGeometry";

export type { SmartPenAction, SmartStroke };

let workerInstance: Worker | null = null;
let requestCounter = 0;
const pending = new Map<number, (actions: SmartPenAction[]) => void>();

function ensureWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL("./smartPen.worker.ts", import.meta.url), {
      type: "module"
    });
    workerInstance.onmessage = (event: MessageEvent<SmartPenResponse>) => {
      const { id, actions } = event.data;
      const resolve = pending.get(id);
      if (resolve) {
        pending.delete(id);
        resolve(actions);
      }
    };
    workerInstance.onerror = () => {
      for (const [, resolve] of pending) resolve([]);
      pending.clear();
    };
  }
  return workerInstance;
}

export function warmSmartPenRecognizer(): void {
  if (typeof Worker === "undefined") return;
  ensureWorker();
}

export function recognizeSmartPenStrokes(strokes: SmartStroke[]): Promise<SmartPenAction[]> {
  if (!strokes.length || typeof Worker === "undefined") {
    return Promise.resolve([]);
  }
  const worker = ensureWorker();
  const id = ++requestCounter;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    const payload: SmartPenRequest = { id, strokes };
    worker.postMessage(payload);
  });
}

export function terminateSmartPenWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  for (const [, resolve] of pending) resolve([]);
  pending.clear();
}

