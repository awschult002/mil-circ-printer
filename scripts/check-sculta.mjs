// Evaluates every part script at every shell size with `sculta eval --strict --critique`
// and fails unless each part is one watertight, manifold solid.
// Usage: node scripts/check-sculta.mjs [--wide] [size ...]
// By default every part is checked at the default print fit (clearance 0.18, cable 12).
// --wide also checks the slider extremes listed in WIDE_FIT_VARIANTS.
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { INSERT_VARIANTS, couponSources, scultaSources, listArrangements } from "../src/lib/connector/geometry.mjs";

const run = promisify(execFile);
const SCULTA = join(import.meta.dirname, "../node_modules/sculta-3d/bin/sculta.mjs");
const args = process.argv.slice(2);
const WIDE = args.includes("--wide");
const sizeArgs = args.filter((a) => a !== "--wide");
const SIZES = sizeArgs.length > 0 ? sizeArgs.map(Number) : [9, 11, 13, 15, 17, 19, 21, 23, 25];

// Between them these builds use every part script and every backshell.
const BUILDS = [
  { style: "plug", gender: "P", backshell: "straight", panel: false, slotted: false },
  { style: "plug", gender: "S", backshell: "elbow45", panel: false, slotted: false },
  { style: "wall", gender: "S", backshell: "boot", panel: true, slotted: true },
  { style: "wall", gender: "P", backshell: "none", panel: false, slotted: false },
  { style: "jam", gender: "S", backshell: "elbow90", panel: true, slotted: false },
];

// Print-fit slider values beyond the 0.18 default, and the smallest cable bore the
// backshell accepts. Failures and detached fragments turned up away from the defaults.
const WIDE_FIT_VARIANTS = [
  { clearance: 0, cableDiameter: 12 },
  { clearance: 0.05, cableDiameter: 12 },
  { clearance: 0.4, cableDiameter: 12 },
  { clearance: 0.18, cableDiameter: 3 },
  { clearance: 0.4, cableDiameter: 3 },
];

function jobsFor(size) {
  // The arrangement with the most contacts is the hardest insert to build.
  const arrangement = listArrangements(size).sort((a, b) => b.count - a.count)[0];
  const jobs = new Map();
  const seen = new Set();
  const fits = WIDE ? [{ clearance: 0.18, cableDiameter: 12 }, ...WIDE_FIT_VARIANTS] : [{ clearance: 0.18, cableDiameter: 12 }];
  for (const fit of fits) {
    const tag = fit.clearance === 0.18 && fit.cableDiameter === 12 ? "" : ` [clearance ${fit.clearance}, cable ${fit.cableDiameter}]`;
    for (const build of BUILDS) {
      const opt = { size, arrangementId: arrangement.id, keying: "N", printedPins: true, pn: "check", ...build, ...fit };
      for (const src of scultaSources(opt)) {
        // Skip a variant that produces the same script as one already queued.
        if (seen.has(src.code)) continue;
        seen.add(src.code);
        // An insert is tried with each facet-count variant, as the app does, until one builds.
        const codes = src.id === "insert" ? INSERT_VARIANTS.map((v) => scultaSources(opt, v).find((p) => p.id === "insert").code) : [src.code];
        jobs.set(`${size} ${build.style}/${build.gender}/${build.backshell} ${src.id}${tag}`, codes);
      }
    }
    for (const src of couponSources({ size, clearance: fit.clearance, pn: "check" })) {
      if (seen.has(src.code)) continue;
      seen.add(src.code);
      jobs.set(`${size} ${src.id}${tag}`, [src.code]);
    }
  }
  return [...jobs];
}

async function checkOne(dir, name, code, attempt) {
  const file = join(dir, `${name.replace(/[^a-z0-9]+/gi, "-")}-${attempt}.sculta`);
  writeFileSync(file, code);
  try {
    const { stdout } = await run(process.execPath, [SCULTA, "eval", "--strict", "--critique", "--json", file], { maxBuffer: 1 << 26 });
    const result = JSON.parse(stdout);
    const parts = Object.values(result.parts);
    const part = parts[parts.length - 1];
    const ok = part.watertight && part.non_manifold_edges === 0 && part.components === 1;
    return { name, ok, detail: `genus ${part.genus}, ${part.components} body, ${part.size.map((v) => v.toFixed(1)).join(" x ")} mm${attempt ? ` (insert variant ${attempt}: ${JSON.stringify(INSERT_VARIANTS[attempt])})` : ""}` };
  } catch (err) {
    const out = err.stdout ? JSON.parse(err.stdout).error : String(err);
    return { name, ok: false, detail: out };
  }
}

/** Tries each script variant in turn and reports the first that builds, else the first failure. */
async function check(dir, [name, codes]) {
  let first;
  for (let i = 0; i < codes.length; i++) {
    const r = await checkOne(dir, name, codes[i], i);
    if (r.ok) return r;
    first ??= r;
  }
  return first;
}

const dir = mkdtempSync(join(tmpdir(), "sculta-check-"));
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
