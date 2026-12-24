import { chromium } from "@playwright/test";
import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { loadEnvironment } from "./environment.mjs";
const e = loadEnvironment();
if (!e.LIVEKIT_URL || !e.LIVEKIT_API_KEY || !e.LIVEKIT_API_SECRET) {
  console.log("LiveKit audio transport: MISSING CREDENTIALS");
  process.exit(1);
}
const room = `writerflow-readiness-${crypto.randomUUID()}`;
const service = new RoomServiceClient(
  e.LIVEKIT_URL.replace(/^wss:/, "https:"),
  e.LIVEKIT_API_KEY,
  e.LIVEKIT_API_SECRET
);
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
    headless: true,
    args: [
      "--no-sandbox",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required"
    ]
  });
  const context = await browser.newContext({ permissions: ["microphone"] });
  const pages = [];
  for (let i = 0; i < 2; i++) {
    const p = await context.newPage();
    await p.goto(e.APP_ORIGIN ?? "http://localhost:5173");
    const t = new AccessToken(e.LIVEKIT_API_KEY, e.LIVEKIT_API_SECRET, {
      identity: `test-${i}`,
      ttl: 120
    });
    t.addGrant({
      roomJoin: true,
      room,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: [2]
    });
    await p.evaluate(
      async ({ url, token }) => {
        const { loadVoiceClient } = await import("/src/features/voice/client.ts");
        const { Room } = await loadVoiceClient();
        const room = new Room();
        globalThis.voiceReadinessRoom = room;
        await room.connect(url, token);
        await room.localParticipant.setMicrophoneEnabled(true, {
          echoCancellation: true,
          noiseSuppression: true
        });
      },
      { url: e.LIVEKIT_URL, token: await t.toJwt() }
    );
    pages.push(p);
  }
  const results = [];
  for (const p of pages) {
    const ok = await p.evaluate(async () => {
      for (let i = 0; i < 100; i++) {
        for (const participant of globalThis.voiceReadinessRoom.remoteParticipants.values())
          for (const publication of participant.audioTrackPublications.values()) {
            if (!publication.track) continue;
            const stats = await publication.track.getRTCStatsReport();
            let bytes = 0;
            stats?.forEach((s) => {
              if (s.type === "inbound-rtp") bytes += s.bytesReceived ?? 0;
            });
            if (bytes > 0) return true;
          }
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    });
    results.push(ok);
  }
  if (!results.every(Boolean)) throw Error("No received media");
  console.log(
    "LiveKit audio transport: PASS — two isolated browser participants published microphone-only synthetic audio and received RTP bytes in both directions. Human audibility/device quality remains untested."
  );
} catch {
  console.log(
    "LiveKit audio transport: FAIL — live browser transport check failed; token and provider details redacted."
  );
  process.exitCode = 1;
} finally {
  if (browser) {
    for (const c of browser.contexts())
      for (const p of c.pages())
        await p
          .evaluate(async () => {
            await globalThis.voiceReadinessRoom?.disconnect();
          })
          .catch(() => {});
    await browser.close();
  }
  await service
    .deleteRoom(room)
    .catch(() =>
      console.log(
        "LiveKit cleanup: CONFIGURED BUT UNTESTED — test room deletion could not be confirmed."
      )
    );
}
