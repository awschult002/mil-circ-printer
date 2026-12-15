// Mates a plug with each receptacle style and measures how much the parts overlap.
// The plug is turned half a turn about Y, as in the viewer, with its shoulder on the
// receptacle's mating face (Z = 0 in both frames). For each pair of parts it prints the
// volume they share (Sculta `intersect`) and, when they do not overlap, the smallest gap
// (Sculta `clearance`). Parts that only touch, like the plug shoulder on the receptacle face,
// share no volume; neither do faces that rest on each other, though Sculta can return a
// sliver a few ten-thousandths of a millimeter thick there, which counts as contact.
// Fails if any pair shares more than 0.001 mm^3 at a print clearance above zero. At zero
// clearance the parts are line to line by design, so overlaps there are only reported.
// Usage: node scripts/check-mate.mjs [size ...]
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { scultaSources, listArrangements } from "../src/lib/connector/geometry.mjs";

const run = promisify(execFile);
const SCULTA = join(import.meta.dirname, "../node_modules/sculta-3d/bin/sculta.mjs");
const SIZES = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [9, 11, 13, 15, 17, 19, 21, 23, 25];
const CLEARANCES = [0, 0.18, 0.4];
const RECEPTACLES = ["wall", "jam"];
const TOLERANCE = 0.001; // mm^3
const SLIVER = 0.001; // mm: an overlap thinner than this is two faces in contact

// Plug parts are prefixed p_, receptacle parts r_.
const PAIRS = [
  ["p_shell", "r_shell"],
  ["p_nut", "r_shell"],
  ["p_insert", "r_insert"],
  ["p_insert", "r_shell"],
  ["p_shell", "r_insert"],
  ["p_insert", "p_shell"],
  ["p_nut", "p_shell"],
  ["r_insert", "r_shell"],
];

function mateScript(size, style, clearance) {
  // The arrangement with the most contacts has the most pins to land in sockets.
  const arrangementId = listArrangements(size).sort((a, b) => b.count - a.count)[0].id;
  const base = { size, arrangementId, keying: "N", clearance, backshell: "none", cableDiameter: 8, printedPins: true, slotted: false, panel: false, pn: "mate" };
  const plug = scultaSources({ ...base, style: "plug", gender: "P" });
  const receptacle = scultaSources({ ...base, style, gender: "S" });
  const code = (sources, id) => sources.find((s) => s.id === id).code;
  // Each part script ends with a part named after its id. Rename it before the next script
  // reuses the name. Scalars carry over, but every script sets its own parameters first.
  let script = "";
  for (const id of ["shell", "nut", "insert"]) script += `${code(plug, id)}\np_${id} = ${id} | rot(0, 180, 0)\ndel("${id}")\n`;
  for (const id of ["shell", "insert"]) script += `${code(receptacle, id)}\nr_${id} = ${id}\ndel("${id}")\n`;
  for (const [a, b] of PAIRS) script += `x_${a}_${b} = ${a} | intersect(${b})\n`;
  for (const [a, b] of PAIRS) script += `_gap_${a}_${b} = clearance(${a}, ${b})\n`;
  return script;
}

async function check(dir, { size, style, clearance }) {
  const name = `${size} plug + ${style} @ ${clearance}`;
  const file = join(dir, `${size}-${style}-${clearance}.sculta`);
  writeFileSync(file, mateScript(size, style, clearance));
  let result;
  try {
    result = JSON.parse((await run(process.execPath, [SCULTA, "eval", "--no-strict", "--json", file], { maxBuffer: 1 << 28 })).stdout);
  } catch (err) {
    // A shared volume of zero is an empty solid, which Sculta reports as an error.
    result = err.stdout ? JSON.parse(err.stdout) : { error: String(err) };
  }
  if (!result.parts) return { name, ok: false, detail: result.error };
  const pairs = PAIRS.map(([a, b]) => {
    const shared = result.parts[`x_${a}_${b}`];
    const thickness = shared ? Math.min(...shared.bbox_max.map((v, i) => v - shared.bbox_min[i])) : 0;
    const volume = shared && thickness >= SLIVER ? shared.volume : 0;
    const query = result.text.match(new RegExp(`clearance\\(${a}, ${b}\\): (\\w+) \\(?min_dist=([0-9.]+)`));
    const gap = query && query[1] === "CLEAR" ? Number(query[2]) : 0;
    return { a, b, volume, gap };
  });
  const ok = clearance === 0 || pairs.every((p) => p.volume <= TOLERANCE);
  const detail = pairs.map((p) => (p.volume > TOLERANCE ? `${p.a}/${p.b} overlap ${p.volume.toFixed(3)} mm^3` : `${p.a}/${p.b} ${p.gap > 0 ? `gap ${p.gap.toFixed(3)}` : "touch"}`)).join(", ");
  return { name, ok, detail, pairs };
}

const dir = mkdtempSync(join(tmpdir(), "sculta-mate-"));
const jobs = SIZES.flatMap((size) => RECEPTACLES.flatMap((style) => CLEARANCES.map((clearance) => ({ size, style, clearance }))));
const results = [];
const workers = Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
  while (jobs.length) results.push(await check(dir, jobs.shift()));
});
await Promise.all(workers);
rmSync(dir, { recursive: true, force: true });

results.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
for (const r of results) console.log(`${r.ok ? (r.name.endsWith("@ 0") ? "info" : "ok  ") : "FAIL"} ${r.name}: ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} mated pairs pass (zero-clearance pairs are reported, not checked).`);
process.exit(failed ? 1 : 0);
