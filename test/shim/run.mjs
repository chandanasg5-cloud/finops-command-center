import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { __run } from "./vitest.mjs";

async function collect(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await collect(p, out);
    else if (e.name.endsWith(".test.ts")) out.push(p);
  }
  return out;
}

const args = process.argv.slice(2);
const files = args.length ? args : await collect("lib");
for (const f of files) await import(pathToFileURL(f).href);

const { passed, failures, total } = await __run();
for (const f of failures) console.error(`FAIL ${f.name}\n  ${f.err.message}`);
console.log(`${passed}/${total} passed`);
process.exit(failures.length ? 1 : 0);
