import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import assert from "node:assert/strict";
import { TokenVerifier } from "livekit-server-sdk";
const url = process.env.TEST_ORIGIN ?? "http://localhost:5173";
const ws = url.replace("http", "ws");
const id = `test-${Date.now()}`;
const clients = [];
const wait = async (fn, label) => {
  for (let i = 0; i < 150; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw Error(`Timeout: ${label}`);
};
function client(name, role = "editor") {
  const document = new Y.Doc();
  const provider = new HocuspocusProvider({
    url: `${ws}/collab/${name}`,
    name,
    document,
    token: `phase0:${name}:${role}`
  });
  clients.push(provider);
  return { document, provider };
}
try {
  assert.equal((await (await fetch(url + "/api/health")).json()).runtime, "workerd");
  const a = client(id),
    b = client(id);
  let acknowledged = false;
  a.provider.on("stateless", ({ payload }) => {
    if (JSON.parse(payload).type === "durable-ack") acknowledged = true;
  });
  await wait(() => a.provider.isSynced && b.provider.isSynced, "initial sync");
  a.document.getText("text").insert(0, "hello");
  await wait(() => b.document.getText("text").toString() === "hello", "binary convergence");
  await wait(() => acknowledged, "SQLite durable acknowledgement");
  a.document.getText("text").insert(0, "A");
  b.document.getText("text").insert(0, "B");
  await wait(
    () => a.document.getText("text").toString() === b.document.getText("text").toString(),
    "concurrent convergence"
  );
  a.provider.awareness.setLocalStateField("user", { name: "Alice" });
  await wait(
    () => [...b.provider.awareness.getStates().values()].some((v) => v.user?.name === "Alice"),
    "awareness"
  );
  const isolated = client(id + "-isolated");
  await wait(() => isolated.provider.isSynced, "isolation sync");
  assert.equal(isolated.document.getText("text").toString(), "");
  const viewer = client(id, "viewer");
  await wait(() => viewer.provider.isSynced, "viewer sync");
  viewer.document.getText("text").insert(0, "FORBIDDEN");
  await new Promise((r) => setTimeout(r, 600));
  assert.ok(!a.document.getText("text").toString().includes("FORBIDDEN"));
  a.document.getMap("diagram:test:nodes").set("node-a", { x: 42, label: "Browser" });
  await wait(
    () => b.document.getMap("diagram:test:nodes").get("node-a")?.x === 42,
    "diagram map sync"
  );
  const expected = a.document.getText("text").toString();
  a.provider.disconnect();
  b.provider.disconnect();
  viewer.provider.disconnect();
  await new Promise((r) => setTimeout(r, 700));
  const reload = client(id);
  await wait(() => reload.provider.isSynced, "reconnect");
  assert.equal(reload.document.getText("text").toString(), expected);
  const { token } = await (await fetch(url + "/api/prototypes/voice")).json();
  const claims = await new TokenVerifier(
    "dummy-api-key",
    "dummy-secret-at-least-32-characters"
  ).verify(token);
  assert.equal(claims.video.room, "writerflow:phase0");
  assert.deepEqual(claims.video.canPublishSources, ["microphone"]);
  console.log(
    "PASS workerd health, two Hocuspocus providers, binary Yjs convergence, concurrent edits, awareness, room isolation, read-only enforcement, reconnect, Worker LiveKit token audio-only scope"
  );
} finally {
  for (const p of clients) p.destroy();
}
