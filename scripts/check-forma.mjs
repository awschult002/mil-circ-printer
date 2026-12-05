// Evaluates every part script at every shell size with `forma-3d eval --strict --critique`
// and fails unless each part is one watertight, manifold solid.
// Usage: node scripts/check-forma.mjs [size ...]
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { couponSources, formaSources, listArrangements } from "../src/lib/connector/geometry.mjs";

const run = promisify(execFile);
const FORMA = join(import.meta.dirname, "../node_modules/forma-3d/bin/forma.mjs");
const SIZES = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [9, 11, 13, 15, 17, 19, 21, 23, 25];

// Between them these builds use every part script and every backshell.
const BUILDS = [
  { style: "plug", gender: "P", backshell: "straight", panel: false, slotted: false },
  { style: "plug", gender: "S", backshell: "elbow45", panel: false, slotted: false },
  { style: "wall", gender: "S", backshell: "boot", panel: true, slotted: true },
  { style: "wall", gender: "P", backshell: "none", panel: false, slotted: false },
  { style: "jam", gender: "S", backshell: "elbow90", panel: true, slotted: false },
];

function jobsFor(size) {
  // The arrangement with the most contacts is the hardest insert to build.
  const arrangement = listArrangements(size).sort((a, b) => b.count - a.count)[0];
  const jobs = new Map();
  for (const build of BUILDS) {
    const opt = { size, arrangementId: arrangement.id, keying: "N", clearance: 0.18, cableDiameter: 12, printedPins: true, pn: "check", ...build };
    for (const src of formaSources(opt)) jobs.set(`${size} ${build.style}/${build.gender}/${build.backshell} ${src.id}`, src.code);
  }
  for (const src of couponSources({ size, clearance: 0.18, pn: "check" })) jobs.set(`${size} ${src.id}`, src.code);
  return [...jobs];
}

async function check(dir, [name, code]) {
  const file = join(dir, `${name.replace(/[^a-z0-9]+/gi, "-")}.forma`);
  writeFileSync(file, code);
  try {
    const { stdout } = await run(process.execPath, [FORMA, "eval", "--strict", "--critique", "--json", file], { maxBuffer: 1 << 26 });
    const result = JSON.parse(stdout);
    const parts = Object.values(result.parts);
    const part = parts[parts.length - 1];
    const ok = part.watertight && part.non_manifold_edges === 0 && part.components === 1;
    return { name, ok, detail: `genus ${part.genus}, ${part.components} body, ${part.size.map((v) => v.toFixed(1)).join(" x ")} mm` };
  } catch (err) {
    const out = err.stdout ? JSON.parse(err.stdout).error : String(err);
    return { name, ok: false, detail: out };
  }
}

const dir = mkdtempSync(join(tmpdir(), "forma-check-"));
const jobs = SIZES.flatMap(jobsFor);
const results = [];
const workers = Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
  while (jobs.length) results.push(await check(dir, jobs.shift()));
});
await Promise.all(workers);
rmSync(dir, { recursive: true, force: true });

results.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name}: ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} parts are single watertight solids.`);
process.exit(failed ? 1 : 0);
