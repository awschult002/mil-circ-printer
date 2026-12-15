// Connector solids for Mil Circ Printer.
// Built with Sculta, formerly Forma (GPL-3.0-or-later, unmodified wasm).
// This file is free software under the same license so it can be combined
// with Sculta. No warranty. See /vendor/sculta/LICENSE and /vendor/sculta/NOTICE.
//
// The geometry lives in one parametric Sculta script per part, in src/sculta/parts.
// part-params.ts turns the size tables into each script's parameters; this file
// picks the parts for a build, runs them and hands back meshes and drawings.

import inserts from "../../data/inserts.json" with { type: "json" };
import { shellSpec } from "./spec.ts";
import { withSession } from "./sculta-engine.mjs";
import {
  CLAMP,
  backshellParams,
  couplingNutParams,
  couponParams,
  insertParams,
  jamNutParams,
  jamReceptacleParams,
  panelParams,
  partScript,
  plugShellParams,
  wallReceptacleParams,
} from "./part-params.ts";

/**
 * @typedef {import("./spec.ts").ShellSize} ShellSize
 * @typedef {Object} BuildOptions
 * @property {number} size
 * @property {"plug" | "wall" | "jam"} style
 * @property {string} arrangementId
 * @property {"P" | "S"} gender
 * @property {"N" | "A" | "B" | "C" | "D" | "E"} keying
 * @property {number} clearance
 * @property {"none" | "straight" | "elbow45" | "elbow90" | "boot"} backshell
 * @property {number} cableDiameter
 * @property {boolean} printedPins
 * @property {boolean} slotted
 * @property {boolean} panel
 * @property {string} pn
 *
 * The size tables are keyed by the nine shell sizes; the UI only offers those.
 * @typedef {Omit<BuildOptions, "size"> & { size: ShellSize }} SizedOptions
 * @typedef {{ size: number, clearance: number, pn: string }} CouponOptions
 * @typedef {import("./part-params.ts").Params} Params
 * @typedef {import("./spec.ts").ShellSpec} ShellSpec
 * @typedef {{ positions: Float32Array, indices: Uint32Array }} Mesh
 * @typedef {{ id: string, label: string, file: string, script: string, params: Params }} PartPlan
 * @typedef {{ draw?: boolean, onSheet?: (sheet: object) => void }} BuildHooks
 * @typedef {{ id: string, label: string, filename: string }} PartMeta
 */

/**
 * @param {ArrayBuffer | Uint8Array} buf
 * @returns {Mesh}
 */
function parseStl(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.byteLength < 84) throw new Error("Sculta returned an empty mesh");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tris = dv.getUint32(80, true);
  const map = new Map();
  const verts = [];
  const indices = new Uint32Array(tris * 3);
  for (let i = 0; i < tris; i++) {
    const base = 84 + i * 50 + 12;
    for (let k = 0; k < 3; k++) {
      const x = dv.getFloat32(base + k * 12, true);
      const y = dv.getFloat32(base + k * 12 + 4, true);
      const z = dv.getFloat32(base + k * 12 + 8, true);
      // Weld only vertices that are bit-identical. Rounding to 0.001 mm merged distinct
      // vertices and turned closed solids into non-manifold meshes.
      const key = `${x},${y},${z}`;
      let idx = map.get(key);
      if (idx === undefined) {
        idx = verts.length / 3;
        verts.push(x, y, z);
        map.set(key, idx);
      }
      indices[i * 3 + k] = idx;
    }
  }
  if (!verts.length) throw new Error("Sculta returned an empty mesh");
  return { positions: Float32Array.from(verts), indices };
}

/** @param {AbortSignal} [signal] */
function aborted(signal) {
  if (signal?.aborted) {
    const err = new Error("aborted");
    err.name = "AbortError";
    throw err;
  }
}

/**
 * @param {string} code
 * @param {string} part
 * @param {boolean} [draw]
 * @returns {Promise<Mesh | { svg: string }>}
 */
async function evalPart(code, part, draw = false) {
  return withSession(async (session) => {
    try {
      session.eval(code, { strict: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const name = msg.match(/on '([^']+)'/);
      const line = name ? code.split("\n").find((l) => l.startsWith(`${name[1]} =`)) : "";
      throw new Error(`${msg.replace(/\s+/g, " ").slice(0, 180)} ${line || ""}`.trim());
    }
    // One compile. The mesh and the drawing are two exports of that same session.
    if (draw) return { svg: new TextDecoder().decode(session.exportBytes("svg", { part })) };
    return parseStl(session.exportBytes("stl", { part }));
  });
}

const BACKSHELL_SCRIPT = {
  straight: "backshell-straight",
  elbow45: "backshell-elbow",
  elbow90: "backshell-elbow",
  boot: "backshell-boot",
};

const BACKSHELL_LABEL = {
  straight: "Straight clamp",
  elbow45: "45° backshell",
  elbow90: "90° backshell",
  boot: "Boot adapter",
};

/**
 * The parts of one connector half, in build order. `id` is the part name the script
 * ends with and the role the viewer uses; `script` is the file in src/sculta/parts.
 */
/**
 * @param {BuildOptions} opt
 * @param {InsertVariant} [variant] facet counts for the insert
 * @returns {PartPlan[]}
 */
function connectorParts(opt, variant) {
  const list = [];
  if (opt.style === "plug") {
    list.push({ id: "shell", label: "Plug shell", file: "shell", script: "plug-shell", params: plugShellParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))) });
    list.push({ id: "nut", label: "Coupling nut", file: "coupling-nut", script: "coupling-nut", params: couplingNutParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))) });
  } else if (opt.style === "jam") {
    list.push({ id: "shell", label: "Jam-nut receptacle", file: "shell", script: "receptacle-jam", params: jamReceptacleParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))) });
    list.push({ id: "jamnut", label: "Jam nut", file: "jam-nut", script: "jam-nut", params: jamNutParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))) });
  } else {
    list.push({ id: "shell", label: "Wall-mount receptacle", file: "shell", script: "receptacle-wall", params: wallReceptacleParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))) });
  }
  list.push({
    id: "insert",
    label: opt.gender === "P" ? "Pin insert" : "Socket insert",
    file: "insert",
    script: "insert",
    params: {
      ...insertParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))),
      ...(variant ?? {}),
    },
  });
  if (opt.backshell !== "none") {
    list.push({
      id: "backshell",
      label: BACKSHELL_LABEL[opt.backshell],
      file: "backshell",
      script: BACKSHELL_SCRIPT[opt.backshell],
      params: backshellParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))),
    });
  }
  // A panel template only makes sense for a receptacle; a plug hangs on its cable.
  if (opt.panel && opt.style !== "plug") {
    list.push({
      id: "panel",
      label: "Panel template",
      file: "panel",
      script: opt.style === "jam" ? "panel-jam" : "panel-wall",
      params: panelParams(/** @type {SizedOptions} */ (/** @type {unknown} */ (opt))),
    });
  }
  return list;
}

/**
 * @param {CouponOptions} opt
 * @returns {PartPlan[]}
 */
function couponParts(opt) {
  return [
    { id: "coupon-male", label: "External thread coupon", file: "thread-external", script: "thread-coupon-external", params: couponParams(/** @type {{ size: ShellSize, clearance: number }} */ (opt), "external") },
    { id: "coupon-female", label: "Internal thread coupon", file: "thread-internal", script: "thread-coupon-internal", params: couponParams(/** @type {{ size: ShellSize, clearance: number }} */ (opt), "internal") },
  ];
}

/**
 * @param {{ pn: string }} opt
 * @param {PartPlan} part
 */
function toSource(opt, part) {
  return { id: part.id, label: part.label, filename: `${opt.pn}-${part.file}.sculta`, code: partScript(part.script, part.params) };
}

/** @param {number} size */
export function listArrangements(size) {
  return Object.entries(inserts)
    .filter(([, v]) => v.shell === size)
    .map(([id, v]) => ({
      id,
      service: v.service,
      count: v.contacts.length,
      sizes: [...new Set(v.contacts.map((c) => c.size))].join("/"),
    }));
}

/** @param {string} id */
export function arrangement(id) {
  return /** @type {Record<string, (typeof inserts)[keyof typeof inserts]>} */ (inserts)[id] ?? null;
}

/** @typedef {{ cavity_segs: number, pin_segs: number }} InsertVariant */

/**
 * Facet counts for the insert cavities and printed pins, in the order the build tries
 * them. The kernel's cut of many cavities, and its union of many pins, sometimes fail the
 * manifold check, and which counts fail depends on the arrangement and clearance, so a
 * rejected variant is followed by the next one. The first is the default in insert.sculta.
 */
export const INSERT_VARIANTS = [
  { cavity_segs: 20, pin_segs: 12 },
  { cavity_segs: 24, pin_segs: 12 },
  { cavity_segs: 18, pin_segs: 12 },
  { cavity_segs: 22, pin_segs: 12 },
  { cavity_segs: 32, pin_segs: 12 },
  { cavity_segs: 20, pin_segs: 16 },
  { cavity_segs: 20, pin_segs: 10 },
  { cavity_segs: 20, pin_segs: 14 },
  { cavity_segs: 20, pin_segs: 8 },
];

/**
 * @param {BuildOptions} opt
 * @param {InsertVariant} [variant] insert facet counts; omit for the default
 */
export function scultaSources(opt, variant) {
  return connectorParts(opt, variant).map((part) => toSource(opt, part));
}

/** @param {unknown} value */
function xmlText(value) {
  return String(value).replace(/[&<>]/g, (ch) => (ch === "&" ? "&" : ch === "<" ? "<" : ">"));
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} tol
 */
function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

/** @param {number} n */
function mm(n) {
  return Number(n).toFixed(2);
}

/** The scripts say units("mm"), so the sheet is already in millimeters. Only the title changes. */
/**
 * @param {string} svg
 * @param {string} title
 */
function relabelDrawing(svg, title) {
  return svg.replace(/PART: [^<]+/, `PART: ${xmlText(title)}`);
}

/**
 * @param {PartMeta} src
 * @param {BuildOptions} opt
 * @param {ShellSpec} spec
 * @param {number[]} box
 * @param {boolean} watertight
 */
function sheetChecks(src, opt, spec, box, watertight) {
  const [x, y, z] = box;
  const rows = [
    {
      label: "Drawing envelope",
      detail: `${x.toFixed(3)} × ${y.toFixed(3)} × ${z.toFixed(3)} mm`,
      ok: null,
    },
    {
      label: "Watertight",
      detail: watertight ? "Closed mesh. No non-manifold edges." : "The mesh did not come out watertight.",
      ok: watertight,
    },
  ];
  if (src.id === "nut") {
    rows.push({
      label: "Coupling nut OD",
      detail: `Size table ${mm(spec.nutOd)} mm. Drawing ${mm(x)} × ${mm(y)} mm.`,
      ok: near(x, spec.nutOd, 0.2) && near(y, spec.nutOd, 0.2),
    });
  } else if (src.id === "shell" && opt.style === "wall") {
    rows.push({
      label: "Square flange",
      detail: `D38999/20 flange ${mm(spec.flange)} mm. Drawing ${mm(x)} × ${mm(y)} mm.`,
      ok: near(x, spec.flange, 0.25) && near(y, spec.flange, 0.25),
    });
    rows.push({
      label: "Threads",
      detail: `${spec.threadCallout}. Accessory ${spec.accCallout}.`,
      ok: null,
    });
  } else if (src.id === "shell" && opt.style === "plug") {
    rows.push({
      label: "Accessory thread",
      detail: `${spec.accCallout}. The envelope is the whole shell, not the thread diameter.`,
      ok: null,
    });
    rows.push({
      label: "Mating thread",
      detail: `The coupling nut carries the internal ${spec.threadCallout}.`,
      ok: null,
    });
  } else if (src.id === "shell" && opt.style === "jam") {
    rows.push({
      label: "Panel thread",
      detail: `${spec.jamCallout}. Shell flats ${mm(spec.jamFlat)} mm.`,
      ok: null,
    });
    rows.push({
      label: "Round flange",
      detail: `D38999/24 flange ${mm(spec.jamFlange)} mm. Drawing ${mm(x)} × ${mm(y)} mm.`,
      ok: near(x, spec.jamFlange, 0.25) && near(y, spec.jamFlange, 0.25),
    });
  } else if (src.id === "jamnut") {
    const flats = spec.jamHex;
    const corner = (2 * flats) / Math.sqrt(3);
    const aligned =
      (near(x, corner, 0.5) && near(y, flats, 0.5)) || (near(y, corner, 0.5) && near(x, flats, 0.5));
    rows.push({
      label: "Across flats",
      detail: `Hex ${mm(flats)} mm, ${mm(corner)} mm corner to corner. Drawing ${mm(x)} × ${mm(y)} mm.`,
      ok: aligned,
    });
  } else if (src.id === "backshell" && opt.backshell === "straight") {
    const env = CLAMP[spec.size];
    const od = Math.max(x, y);
    rows.push({
      label: "Coupling OD",
      detail: `AS85049/38 max ${mm(env.od)} mm. Drawing ${mm(od)} mm.`,
      ok: near(od, env.od, 0.45),
    });
    rows.push({
      label: "Overall length",
      detail: `AS85049/38 max ${mm(env.len)} mm. Drawing ${mm(z)} mm.`,
      ok: z <= env.len + 0.08 && z >= env.len - 2.5,
    });
  } else if (src.id === "backshell") {
    rows.push({
      label: "Accessory",
      detail: `Threads onto ${spec.accCallout}. An elbow or boot is not a single table envelope.`,
      ok: null,
    });
  } else if (src.id === "insert") {
    rows.push({
      label: "Contact map",
      detail: `MIL-STD-1560 ${opt.arrangementId}. This outline is the insert disk, not a contact diameter.`,
      ok: null,
    });
  } else if (src.id === "panel") {
    const bore = opt.style === "jam" ? spec.jamPanel : spec.panelBore;
    rows.push({
      label: "Panel cutout",
      detail: `Bore ${mm(bore)} mm. The sheet is the template, larger than the hole.`,
      ok: null,
    });
  } else if (src.id === "coupon-male" || src.id === "coupon-female") {
    rows.push({
      label: "Thread lead",
      detail: `Series III lead ${mm(spec.lead)} mm (0.300 in). Try this pair before printing a shell.`,
      ok: null,
    });
  }
  return rows;
}

/**
 * @param {PartMeta} src
 * @param {string} raw
 * @param {BuildOptions} opt
 * @param {ShellSpec} spec
 */
function finishSheet(src, raw, opt, spec) {
  const size = raw.match(/SIZE:\s*([\d.]+)\s*x\s*([\d.]+)\s*x\s*([\d.]+)/);
  const box = size ? [Number(size[1]), Number(size[2]), Number(size[3])] : [0, 0, 0];
  const watertight = raw.includes("WATERTIGHT (NM=0)");
  return {
    id: src.id,
    label: src.label,
    filename: src.filename,
    svg: relabelDrawing(raw, src.label),
    box,
    watertight,
    checks: sheetChecks(src, opt, spec, box, watertight),
  };
}

/**
 * Which INSERT_VARIANTS index built, for each insert, keyed by its default script. The
 * download path asks for it after the build, so it does not compile the insert again.
 * @type {Map<string, number>}
 */
const builtInsertVariant = new Map();

/**
 * The variant indices to try for an insert, the one that built last time first.
 * @param {string} key
 */
function variantOrder(key) {
  const order = INSERT_VARIANTS.map((_, i) => i);
  const known = builtInsertVariant.get(key);
  return known === undefined ? order : [known, ...order.filter((i) => i !== known)];
}

/**
 * @param {PartPlan} part
 * @param {string} name
 * @param {boolean} draw
 * @param {AbortSignal} [signal]
 */
async function evalWithRetries(part, name, draw, signal) {
  const base = partScript(part.script, part.params);
  if (part.id !== "insert") return evalPart(base, name, draw);
  let failure;
  for (const i of variantOrder(base)) {
    aborted(signal);
    try {
      const made = await evalPart(partScript(part.script, { ...part.params, ...INSERT_VARIANTS[i] }), name, draw);
      builtInsertVariant.set(base, i);
      return made;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      failure ??= err;
    }
  }
  throw failure;
}

/**
 * The first insert variant whose script the kernel accepts, or undefined if none is.
 * Compiles only, and not at all for an insert that has already been built.
 * @param {BuildOptions} opt
 * @param {AbortSignal} [signal]
 * @returns {Promise<InsertVariant | undefined>}
 */
export async function insertVariantFor(opt, signal) {
  const part = connectorParts(opt).find((p) => p.id === "insert");
  if (!part) return undefined;
  const base = partScript(part.script, part.params);
  for (const i of variantOrder(base)) {
    aborted(signal);
    const code = partScript(part.script, { ...part.params, ...INSERT_VARIANTS[i] });
    try {
      await withSession((session) => {
        session.eval(code, { strict: true });
      });
      builtInsertVariant.set(base, i);
      return INSERT_VARIANTS[i];
    } catch {
      // try the next variant
    }
  }
  return undefined;
}

/**
 * Like scultaSources, but the insert is written with the facet counts that actually
 * build, so the script runs unchanged in Sculta. If no variant builds, the default one.
 * @param {BuildOptions} opt
 * @param {AbortSignal} [signal]
 */
export async function resolveSources(opt, signal) {
  return scultaSources(opt, await insertVariantFor(opt, signal));
}

/**
 * Runs each part script. With hooks.draw it sends drawing sheets instead of meshes.
 * @param {BuildOptions} opt
 * @param {PartPlan[]} list
 * @param {(part: PartPlan) => string} partName
 * @param {AbortSignal} [signal]
 * @param {BuildHooks} [hooks]
 * @returns {Promise<Array<PartMeta & Mesh>>}
 */
async function buildParts(opt, list, partName, signal, hooks) {
  const spec = shellSpec(/** @type {ShellSize} */ (opt.size));
  const draw = Boolean(hooks?.draw);
  const parts = [];
  for (const part of list) {
    aborted(signal);
    const made = await evalWithRetries(part, partName(part), draw, signal);
    aborted(signal);
    const filename = `${opt.pn}-${part.file}`;
    if (draw) {
      const { svg } = /** @type {{ svg: string }} */ (made);
      hooks?.onSheet?.(finishSheet({ id: part.id, label: part.label, filename: `${filename}.svg` }, svg, opt, spec));
    } else {
      parts.push({ id: part.id, label: part.label, filename: `${filename}.stl`, .../** @type {Mesh} */ (made) });
    }
  }
  return parts;
}

/**
 * @param {BuildOptions} opt
 * @param {AbortSignal} [signal]
 * @param {BuildHooks} [hooks]
 */
export async function buildConnector(opt, signal, hooks) {
  aborted(signal);
  const parts = await buildParts(opt, connectorParts(opt), (part) => part.id, signal, hooks);
  return { spec: shellSpec(/** @type {ShellSize} */ (opt.size)), parts };
}

/** @param {CouponOptions} opt */
export function couponSources(opt) {
  return couponParts(opt).map((part) => toSource(opt, part));
}

/**
 * @param {CouponOptions} opt
 * @param {AbortSignal} [signal]
 * @param {BuildHooks} [hooks]
 */
export async function buildCoupon(opt, signal, hooks) {
  aborted(signal);
  return buildParts(/** @type {BuildOptions} */ (opt), couponParts(opt), () => "coupon", signal, hooks);
}

/**
 * Same compile as the mesh. The SVG is the drawing export of that session.
 * @param {BuildOptions} opt
 * @param {AbortSignal | undefined} signal
 * @param {(sheet: object) => void} onSheet
 */
export async function drawConnector(opt, signal, onSheet) {
  const hooks = { draw: true, onSheet };
  await buildConnector(opt, signal, hooks);
  await buildCoupon({ size: opt.size, clearance: opt.clearance, pn: opt.pn }, signal, hooks);
}

/** @param {Array<{ indices: Uint32Array }>} parts */
export function meshStats(parts) {
  let tris = 0;
  for (const p of parts) tris += p.indices.length / 3;
  return { tris, parts: parts.length };
}
