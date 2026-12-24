import { HocuspocusProvider } from "@hocuspocus/provider";
import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";
import { randomId } from "../../../shared/diagrams";

export function connectRoom({
  id,
  epoch,
  userId,
  readOnly,
  token,
  status,
  ready,
  denied,
  onSyncCheck
}: {
  id: string;
  epoch: number;
  userId: string;
  readOnly: boolean;
  token: () => string;
  status: (message: string) => void;
  ready: () => void;
  denied: () => void;
  onSyncCheck?: () => void;
}) {
  const doc = new Y.Doc();
  const url = new URL(`/collab/${id}`, location.origin);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("epoch", String(epoch));
  const cache = readOnly
    ? null
    : new IndexeddbPersistence(`writerflow:${userId}:${id}:${epoch}`, doc);
  let connected = false;
  let retrying = false;
  let authenticated = false;
  let serverReadOnly = readOnly;
  let synchronized = false;
  let disposed = false;
  let probe: string | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deniedCurrent = false;

  function schedule() {
    if (serverReadOnly || readOnly || !connected || !synchronized || deniedCurrent) return;
    clearTimeout(timer);
    clearTimeout(timeout);
    probe = undefined;
    status("Saving…");
    timer = setTimeout(() => {
      if (provider.unsyncedChanges !== 0) {
        timeout = setTimeout(() => status("Save failed · edits kept on this device"), 6000);
        return;
      }
      probe = `save:${randomId()}`;
      provider.sendStateless(probe);
      timeout = setTimeout(() => status("Save failed · waiting for server"), 6000);
    }, 180);
  }

  const provider = new HocuspocusProvider({
    url: url.toString(),
    name: id,
    document: doc,
    token,
    flushDelay: 40,
    onStatus: ({ status: network }) => {
      connected = network === "connected";
      if (!connected) {
        if (network === "disconnected") retrying = true;
        synchronized = false;
        probe = undefined;
        clearTimeout(timer);
        clearTimeout(timeout);
        if (!deniedCurrent) {
          status(
            !navigator.onLine ? "Offline" : retrying ? "Reconnecting…" : "Connecting to collaborators…"
          );
        }
      }
    },
    onAuthenticated: ({ scope }) => {
      serverReadOnly = scope === "readonly";
      if (authenticated || deniedCurrent) onSyncCheck?.();
      authenticated = true;
      deniedCurrent = false;
    },
    onSynced: ({ state }) => {
      synchronized = state;
      if (state) {
        ready();
        if (serverReadOnly || readOnly) status("Read only");
        else schedule();
      }
    },
    onAuthenticationFailed: () => {
      deniedCurrent = true;
      clearTimeout(timer);
      clearTimeout(timeout);
      probe = undefined;
      denied();
      status("Access changed · reopen the document");
    },
    onUnsyncedChanges: () => schedule(),
    onStateless: ({ payload }) => {
      if (
        connected &&
        synchronized &&
        probe &&
        payload === probe &&
        provider.unsyncedChanges === 0
      ) {
        clearTimeout(timeout);
        probe = undefined;
        status("Saved");
      }
    }
  });
  const offline = () => status("Offline");
  const online = () => (connected ? schedule() : status("Reconnecting…"));
  addEventListener("offline", offline);
  addEventListener("online", online);
  if (cache)
    void cache.whenSynced
      .then(() => {
        if (!disposed && doc.getXmlFragment("default").length) ready();
      })
      .catch(() => {
        if (!disposed) status("Local recovery unavailable");
      });
  return {
    doc,
    provider,
    destroy() {
      disposed = true;
      clearTimeout(timer);
      clearTimeout(timeout);
      removeEventListener("offline", offline);
      removeEventListener("online", online);
      provider.destroy();
      void cache?.destroy();
      doc.destroy();
    }
  };
}
