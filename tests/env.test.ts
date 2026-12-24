import { expect, test } from "vitest";
import { workerEnvironment } from "../worker/environment";

test("unconfigured optional services allow local startup while malformed URLs fail", () => {
  expect(workerEnvironment({ LIVEKIT_URL: "", GROQ_API_KEY: "" })).toEqual({
    LIVEKIT_URL: undefined,
    GROQ_API_KEY: undefined
  });
  expect(() => workerEnvironment({ LIVEKIT_URL: "not a url" })).toThrow();
  expect(workerEnvironment({ LIVEKIT_URL: "wss://example.livekit.cloud" }).LIVEKIT_URL).toBe(
    "wss://example.livekit.cloud"
  );
});
