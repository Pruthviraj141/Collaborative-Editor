import { readdirSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { loadEnvironment } from "./environment.mjs";
const e = loadEnvironment();
const privateKeys = [
  "SUPABASE_SECRET_KEY",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "GROQ_API_KEY"
];
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else files.push(p);
  }
}
if (!existsSync("dist/client")) throw Error("Build the browser before scanning.");
walk("dist/client");
let leaked = false;
for (const f of files) {
  const text = readFileSync(f, "utf8");
  if (privateKeys.some((k) => e[k] && text.includes(e[k]))) leaked = true;
}
// The Vite Cloudflare plugin copies local dev bindings beside the Worker build.
// Never leave that credential file in a distributable build artifact.
for (const dir of readdirSync("dist", { withFileTypes: true }))
  if (dir.isDirectory()) rmSync(join("dist", dir.name, ".dev.vars"), { force: true });
if (leaked) {
  console.error("FAIL: private configuration detected in browser output. Details redacted.");
  process.exitCode = 1;
} else
  console.log(
    "PASS: browser artifacts contain no configured private credentials; copied Worker development bindings removed."
  );
