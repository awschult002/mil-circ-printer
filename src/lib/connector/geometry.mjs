// @ts-nocheck
// Connector solids for Mil Circ Printer.
// Built with Forma (GPL-3.0-or-later, unmodified wasm). This file is free
// software under the same license so it can be combined with Forma.
// No warranty. See /vendor/forma/LICENSE and /vendor/forma/NOTICE.
//
// The geometry lives in one parametric Forma script per part, in src/forma/parts.
// part-params.ts turns the size tables into each script's parameters; this file
// picks the parts for a build, runs them and hands back meshes and drawings.

import inserts from "../../data/inserts.json" with { type: "json" };
import { shellSpec } from "./spec.ts";
import { withSession } from "./forma-engine.mjs";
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

function parseStl(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.byteLength < 84) throw new Error("Forma returned an empty mesh");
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
      const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
      let idx = map.get(key);
      if (idx === undefined) {
        idx = verts.length / 3;
        verts.push(x, y, z);
        map.set(key, idx);
      }
      indices[i * 3 + k] = idx;
    }
  }
  if (!verts.length) throw new Error("Forma returned an empty mesh");
  return { positions: Float32Array.from(verts), indices };
}

function aborted(signal) {
  if (signal?.aborted) {
    const err = new Error("aborted");
    err.name = "AbortError";
    throw err;
  }
}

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
 * ends with and the role the viewer uses; `script` is the file in src/forma/parts.
 */
function connectorParts(opt) {
  const list = [];
  if (opt.style === "plug") {
    list.push({ id: "shell", label: "Plug shell", file: "shell", script: "plug-shell", params: plugShellParams(opt) });
    list.push({ id: "nut", label: "Coupling nut", file: "coupling-nut", script: "coupling-nut", params: couplingNutParams(opt) });
  } else if (opt.style === "jam") {
    list.push({ id: "shell", label: "Jam-nut receptacle", file: "shell", script: "receptacle-jam", params: jamReceptacleParams(opt) });
    list.push({ id: "jamnut", label: "Jam nut", file: "jam-nut", script: "jam-nut", params: jamNutParams(opt) });
  } else {
    list.push({ id: "shell", label: "Wall-mount receptacle", file: "shell", script: "receptacle-wall", params: wallReceptacleParams(opt) });
  }
  list.push({
    id: "insert",
    label: opt.gender === "P" ? "Pin insert" : "Socket insert",
    file: "insert",
    script: "insert",
    params: insertParams(opt),
  });
  if (opt.backshell !== "none") {
    list.push({
      id: "backshell",
      label: BACKSHELL_LABEL[opt.backshell],
      file: "backshell",
      script: BACKSHELL_SCRIPT[opt.backshell],
      params: backshellParams(opt),
    });
  }
  // A panel template only makes sense for a receptacle; a plug hangs on its cable.
  if (opt.panel && opt.style !== "plug") {
    list.push({
      id: "panel",
      label: "Panel template",
      file: "panel",
      script: opt.style === "jam" ? "panel-jam" : "panel-wall",
      params: panelParams(opt),
    });
  }
  return list;
}

function couponParts(opt) {
  return [
    { id: "coupon-male", label: "External thread coupon", file: "thread-external", script: "thread-coupon-external", params: couponParams(opt, "external") },
    { id: "coupon-female", label: "Internal thread coupon", file: "thread-internal", script: "thread-coupon-internal", params: couponParams(opt, "internal") },
  ];
}

function toSource(opt, part) {
  return { id: part.id, label: part.label, filename: `${opt.pn}-${part.file}.forma`, code: partScript(part.script, part.params) };
}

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

export function arrangement(id) {
  return inserts[id] ?? null;
}

export function formaSources(opt) {
  return connectorParts(opt).map((part) => toSource(opt, part));
}

function xmlText(value) {
  return String(value).replace(/[&<>]/g, (ch) => (ch === "&" ? "&" : ch === "<" ? "<" : ">"));
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

function mm(n) {
  return Number(n).toFixed(2);
}

/** The scripts say units("mm"), so the sheet is already in millimeters. Only the title changes. */
function relabelDrawing(svg, title) {
  return svg.replace(/PART: [^<]+/, `PART: ${xmlText(title)}`);
}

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

/** Runs each part script. With hooks.draw it sends drawing sheets instead of meshes. */
async function buildParts(opt, list, partName, signal, hooks) {
  const spec = shellSpec(opt.size);
  const draw = Boolean(hooks?.draw);
  const parts = [];
  for (const part of list) {
    aborted(signal);
    const code = partScript(part.script, part.params);
    const made = await evalPart(code, partName(part), draw);
    aborted(signal);
    const filename = `${opt.pn}-${part.file}`;
    if (draw) {
      hooks.onSheet(finishSheet({ id: part.id, label: part.label, filename: `${filename}.svg` }, made.svg, opt, spec));
    } else {
      parts.push({ id: part.id, label: part.label, filename: `${filename}.stl`, ...made });
    }
  }
  return parts;
}

export async function buildConnector(opt, signal, hooks) {
  aborted(signal);
  const parts = await buildParts(opt, connectorParts(opt), (part) => part.id, signal, hooks);
  return { spec: shellSpec(opt.size), parts };
}

export function couponSources(opt) {
  return couponParts(opt).map((part) => toSource(opt, part));
}

export async function buildCoupon(opt, signal, hooks) {
  aborted(signal);
  return buildParts(opt, couponParts(opt), () => "coupon", signal, hooks);
}

/** Same compile as the mesh. The SVG is the drawing export of that session. */
export async function drawConnector(opt, signal, onSheet) {
  const hooks = { draw: true, onSheet };
  await buildConnector(opt, signal, hooks);
  await buildCoupon({ size: opt.size, clearance: opt.clearance, pn: opt.pn }, signal, hooks);
}

export function meshStats(parts) {
  let tris = 0;
  for (const p of parts) tris += p.indices.length / 3;
  return { tris, parts: parts.length };
}
