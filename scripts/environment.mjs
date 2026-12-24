import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
export function loadEnvironment() {
  const env = {};
  for (const name of [".env.local", ".dev.vars"])
    if (existsSync(resolve(name))) {
      for (const line of readFileSync(resolve(name), "utf8").split(/\r?\n/)) {
        const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
        if (match) env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
      }
    }
  return { ...env, ...process.env };
}
export async function request(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
}
