import { expect, test } from "vitest";
import { resolveShareOrigin } from "../worker/share";
import type { Bindings } from "../worker/index";

const emptyEnv = {} as Bindings;

test("resolveShareOrigin preserves non-loopback request origins and forwarded HTTPS", () => {
  const lan = resolveShareOrigin(new Request("http://192.168.1.11:5173/api/documents/1/share"), emptyEnv);
  expect(lan).toEqual({ origin: "http://192.168.1.11:5173", isLoopback: false });

  const tunnel = resolveShareOrigin(
    new Request("http://localhost:5173/api/documents/1/share", {
      headers: {
        "x-forwarded-host": "demo-preview.trycloudflare.com",
        "x-forwarded-proto": "https"
      }
    }),
    emptyEnv
  );
  expect(tunnel).toEqual({ origin: "https://demo-preview.trycloudflare.com", isLoopback: false });
});

test("resolveShareOrigin falls back to configured non-loopback APP_ORIGIN when request is localhost", () => {
  const resolved = resolveShareOrigin(new Request("http://localhost:5173/api/documents/1/share"), {
    ...emptyEnv,
    APP_ORIGIN: "https://share.writerflow.example"
  });
  expect(resolved).toEqual({ origin: "https://share.writerflow.example", isLoopback: false });

  const localOnly = resolveShareOrigin(new Request("http://localhost:5173/api/documents/1/share"), {
    ...emptyEnv,
    APP_ORIGIN: "http://localhost:5173"
  });
  expect(localOnly).toEqual({ origin: "http://localhost:5173", isLoopback: true });
});

