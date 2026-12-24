import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import assert from "node:assert/strict";
const mode = process.argv[2];
const d = new Y.Doc();
const p = new HocuspocusProvider({
  url: "ws://localhost:5173/collab/restart-proof",
  name: "restart-proof",
  document: d,
  token: "phase0:restart-proof:editor"
});
for (let i = 0; i < 150 && !p.isSynced; i++) await new Promise((r) => setTimeout(r, 100));
assert.ok(p.isSynced);
if (mode === "write") {
  d.getMap("proof").set("value", "survives-process-restart");
  await new Promise((r) => setTimeout(r, 500));
} else assert.equal(d.getMap("proof").get("value"), "survives-process-restart");
p.destroy();
console.log(`PASS persistence ${mode}`);
