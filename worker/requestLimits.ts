import { HTTPException } from "hono/http-exception";
import { digest } from "./access";
import type { Bindings } from "./index";

export const actionLimits = {
  ai: { count: 8, windowMs: 60_000 },
  "guest-join": { count: 24, windowMs: 300_000 },
  voice: { count: 15, windowMs: 60_000 },
  upload: { count: 20, windowMs: 300_000 }
} as const;

export type LimitedAction = keyof typeof actionLimits;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function rejection(status: 400 | 413 | 429 | 503, error: string, headers?: HeadersInit) {
  return new HTTPException(status, { res: Response.json({ error }, { status, headers }) });
}

export async function limitAction(env: Bindings, action: LimitedAction, identity: string) {
  const key = await digest(identity);
  const limiter = env.DOCUMENTS.getByName(`limit:${action}:${key}`);
  const response = await limiter.fetch(`https://room.internal/action-limit/${action}`, { method: "POST" });
  if (response.status === 429) {
    throw rejection(429, "Too many requests. Wait a moment and try again.", {
      "Retry-After": response.headers.get("Retry-After") ?? "60"
    });
  }
  if (!response.ok) throw rejection(503, "This action is temporarily unavailable. Try again.");
}

export async function readBoundedBody(request: Request, maxBytes: number, message = "Request is too large.") {
  if (Number(request.headers.get("Content-Length")) > maxBytes) {
    await request.body?.cancel().catch(() => undefined);
    throw rejection(413, message);
  }
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw rejection(413, message);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const bytes = await readBoundedBody(request, maxBytes);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw rejection(400, "Invalid request body.");
  }
}
