// @ts-nocheck
// Connector solids for Mil Circ Printer.
// Built with Forma (GPL-3.0-or-later, unmodified wasm). This file is free
// software under the same license so it can be combined with Forma.
// No warranty. See /vendor/forma/LICENSE and /vendor/forma/NOTICE.

import inserts from "../../data/inserts.json" with { type: "json" };
import { shellSpec, keyAngles, PIN_DIA } from "./spec.ts";
import { withSession } from "./forma-engine.mjs";

function n(v) {
  if (!Number.isFinite(v)) throw new Error("A dimension was not a finite number");
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? "0" : String(r);
}

class Script {
  constructor() {
    this.lines = [];
    this.k = 0;
    this.knobs = [];
  }
  note(text) {
    this.lines.push(`# ${text}`);
  }
  /** A named number the rest of the pipeline reads. Edit this, not the solids. */
  bind(name, value) {
    const num = n(value);
    this.lines.push(`${name} = ${num}`);
    this.knobs.push({ name, value: num });
    return name;
  }
  let(expr, name) {
    const id = name || `v${this.k++}`;
    this.lines.push(`${id} = ${expr}`);
    return id;
  }
  code() {
    return this.lines.join("\n");
  }
}

function dim(v) {
  return typeof v === "string" ? v : n(v);
}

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

function atList(pts) {
  return `[${pts.map(([x, y, z = 0]) => `(${n(x)},${n(y)},${n(z)})`).join(",")}]`;
}

function keySolid(angleCw, widthDeg, rInner, rOuter, z0, z1, mirrorX) {
  const midR = (rInner + rOuter) / 2;
  const arc = Math.max(0.75, midR * widthDeg * (Math.PI / 180));
  const radial = Math.max(0.45, rOuter - rInner);
  const h = Math.max(0.4, z1 - z0);
  const spin = mirrorX ? angleCw : -angleCw;
  return `box(${n(arc)}, ${n(radial)}, ${n(h)}, at=(0,${n(midR)},${n((z0 + z1) / 2)})) | rot(0,0,${n(spin)})`;
}

/** Three-start external thread: a core plus three helical ribs. */
function addTripleMale(s, o) {
  const rRootNum = o.rRootNum ?? o.rRoot;
  const leadNum = o.leadNum ?? o.lead;
  const lengthNum = o.lengthNum ?? o.length;
  const z0Num = o.z0Num ?? o.z0;
  const named = typeof o.rRoot === "string";
  const toothLen = Math.max(leadNum * 0.55, Math.min(lengthNum - 0.7, leadNum * 0.96));
  const turns = Math.max(0.5, toothLen / leadNum);
  const root = dim(o.rRoot);
  const crest = dim(o.rCrest);
  const z = dim(o.z0);
  const len = dim(o.length);
  const pitch = dim(o.lead);
  const segs = o.segs ?? 36;
  const toothZ = named ? `(${z}+0.4)` : n(z0Num + 0.4);
  const full = s.let(
    `thread(r_minor=${root}, r_major=${crest}, pitch=${pitch}, turns=${n(turns)}, segs=${segs}, z0=${toothZ})`,
  );
  const ann = s.let(
    `pipe(${named ? `(${crest}+0.15)` : n(o.rCrest + 0.15)}, ${named ? `(${root}-0.05)` : n(o.rRoot - 0.05)}, ${named ? `(${n(toothLen)}+1.2)` : n(toothLen + 1.2)}, segs=48, z0=${named ? `(${toothZ}-0.45)` : n(z0Num + 0.4 - 0.45)})`,
  );
  const t1 = s.let(`${full} | intersect(${ann})`);
  const t2 = s.let(`${t1} | rot(0,0,120)`);
  const t3 = s.let(`${t1} | rot(0,0,240)`);
  const core = s.let(
    `cyl(${named ? `(${root}+0.2)` : n(rRootNum + 0.2)}, ${named ? `(${len}+0.4)` : n(lengthNum + 0.4)}, segs=64, z0=${named ? `(${z}-0.2)` : n(z0Num - 0.2)})`,
  );
  return s.let(`${core} | add(${t1}) | add(${t2}) | add(${t3})`);
}

/** Three-start internal thread cut into a tube. Returns the tube name. */
function addTripleFemale(s, { z0, length, rCrest, rRoot, rOuter, lead, segs = 32, wallSegs = 72, lengthNum, leadNum }) {
  const numeric = typeof rCrest === "number";
  const turns = Math.max(0.45, Math.min(1.05, ((lengthNum ?? length) * 0.92) / (leadNum ?? lead)));
  const crest = dim(rCrest);
  const root = dim(rRoot);
  const outer = dim(rOuter);
  const z = dim(z0);
  const len = dim(length);
  const pitch = dim(lead);
  const full = s.let(
    `thread(r_minor=${crest}, r_major=${root}, pitch=${pitch}, turns=${n(turns)}, segs=${segs}, z0=${numeric ? n(z0 + 0.2) : `(${z}+0.2)`})`,
  );
  const ann = s.let(
    `pipe(${numeric ? n(rRoot + 0.18) : `(${root}+0.18)`}, ${numeric ? n(rCrest - 0.32) : `(${crest}-0.32)`}, ${numeric ? n(length + 0.7) : `(${len}+0.7)`}, segs=40, z0=${numeric ? n(z0 - 0.25) : `(${z}-0.25)`})`,
  );
  const tooth = s.let(`${full} | intersect(${ann})`);
  const g1 = s.let(`${ann} | cut(${tooth})`);
  const g2 = s.let(`${g1} | rot(0,0,120)`);
  const g3 = s.let(`${g1} | rot(0,0,240)`);
  const grooves = s.let(`${g1} | add(${g2}) | add(${g3})`);
  const tube = s.let(
    `pipe(${outer}, ${numeric ? n(rCrest - 0.48) : `(${crest}-0.48)`}, ${len}, segs=${wallSegs}, z0=${z})`,
  );
  return s.let(`${tube} | cut(${grooves})`);
}

function wireExitR(spec, boreR, c) {
  const underThread = spec.accMajor / 2 - 1.15 - c;
  return Math.max(2.4, Math.min(boreR - 0.4, underThread));
}

function addMetricMale(s, z0, length, majorDia, clearance) {
  if (typeof majorDia === "string" || typeof z0 === "string") {
    const major = dim(majorDia);
    const fit = dim(clearance);
    const turns = typeof length === "number" ? n(Math.max(1.2, length / 1)) : "6";
    return s.let(
      `thread(r_minor=(${major}/2 - ${fit} - 0.62), r_major=(${major}/2 - ${fit}), pitch=1, turns=${turns}, segs=24, z0=${dim(z0)})`,
    );
  }
  const crest = majorDia / 2 - clearance;
  const root = crest - 0.62;
  const turns = Math.max(1.2, length / 1);
  return s.let(
    `thread(r_minor=${n(root)}, r_major=${n(crest)}, pitch=1, turns=${n(turns)}, segs=24, z0=${n(z0)})`,
  );
}

function layoutOf(opt) {
  const spec = shellSpec(opt.size);
  const arr = inserts[opt.arrangementId];
  if (!arr || arr.shell !== opt.size) throw new Error("Insert does not match shell size");
  const c = Math.max(0, Math.min(0.4, Number(opt.clearance) || 0));
  let maxCav = 2.2;
  for (const ct of arr.contacts) {
    maxCav = Math.max(maxCav, Math.hypot(ct.x, ct.y) + (PIN_DIA[ct.size] ?? 1) / 2);
  }
  let boreR = spec.extRootR - 1.2;
  const need = maxCav + 1.2;
  if (need > boreR) boreR = Math.min(need, spec.extRootR - 0.65);
  const noseR = boreR - 0.3 - c;
  const keyTipR = Math.min(boreR - 0.06 - c * 0.5, spec.intCrestR - 0.35);
  const insertR = boreR - 0.28 - c * 0.2;
  const setback = opt.gender === "P" ? 2.15 : 1.55;
  return { spec, arr, c, maxCav, boreR, noseR, keyTipR, insertR, setback, noseLen: 6.3 };
}

function cutFlangeHoles(s, body, spec, z0, z1, slotted) {
  const signs = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const pts = signs.map(([sx, sy]) => [(sx * spec.holeX) / 2, (sy * spec.holeY) / 2, (z0 + z1) / 2]);
  if (!slotted) {
    const h = z1 - z0 + 1.2;
    return s.let(
      `${body} | cut(cyl(${n(spec.slotW / 2)}, ${n(h)}, segs=24, z0=${n(z0 - 0.6)}), at=${atList(pts.map(([x, y]) => [x, y, 0]))})`,
    );
  }
  let next = body;
  for (const [x, y, z] of pts) {
    const tool = s.let(
      `box(${n(Math.max(spec.slotL, spec.slotW + 0.2))}, ${n(spec.slotW)}, ${n(z1 - z0 + 1.2)}, at=(${n(x)},${n(y)},${n(z)}))`,
    );
    next = s.let(`${next} | cut(${tool})`);
  }
  return next;
}

function plugCode(opt, d) {
  const { spec, c, noseR, keyTipR, insertR, setback, noseLen, maxCav } = d;
  const barrelLen = 12.5;
  const accLen = 7.2;
  const barrelR = Math.max(4, Math.min(noseR - 0.35, spec.accMajor / 2 + 0.4));
  const zRear = -(barrelLen + accLen);
  const accRoot = spec.accMajor / 2 - 0.62 - c;
  const exitR = wireExitR(spec, Math.max(insertR, maxCav + 0.8), c);
  const s = new Script();
  s.note("Plug shell, D38999/26 style. Millimeters. Z points out the mating face.");
  s.note("Change the knobs. clearance opens the fit. nose_r is the plug nose.");
  const clearance = s.bind("clearance", c);
  const noseN = s.bind("nose_r", noseR);
  const barrelN = s.bind("barrel_r", barrelR);
  const accMajor = s.bind("acc_major", spec.accMajor);
  const barrelLenN = s.bind("barrel_len", barrelLen);
  const accLenN = s.bind("acc_len", accLen);
  const noseLenN = s.bind("nose_len", noseLen);
  const insertN = s.bind("insert_r", insertR);
  const exitN = s.bind("exit_r", exitR);
  const setbackN = s.bind("setback", setback);
  const accRootN = s.bind("acc_root", accRoot);
  const rearN = s.bind("rear_z", zRear);
  const rev = s.let(
    `revolve([(${accRootN}+0.08, ${rearN}), (${accRootN}+0.08, -${barrelLenN}+0.2), (${barrelN}, -${barrelLenN}+0.2), (${barrelN}, 0), (${noseN}, 0), (${noseN}, ${noseLenN})], segs=80)`,
  );
  const acc = addMetricMale(s, `${rearN}+0.2`, accLen - 0.45, accMajor, clearance);
  let body = s.let(`${rev} | add(${acc})`);
  const angles = [0, ...keyAngles(opt.size, opt.keying)];
  for (let i = 0; i < angles.length; i++) {
    const key = s.let(keySolid(angles[i], i === 0 ? 18 : 11, noseR - 0.05, keyTipR, 0.35, noseLen - 0.25, true));
    body = s.let(`${body} | add(${key})`);
  }
  const pocket = s.let(`cyl(${insertN}+0.12, 3.9, segs=48, z0=(0-${setbackN}-3.75))`);
  const through = s.let(
    `cyl(${exitN}, ${noseLenN}-${rearN}+0.9, segs=48, z0=(${rearN}-0.45))`,
  );
  const front = s.let(
    `cyl(${n(Math.max(exitR + 0.6, Math.min(insertR, noseR - 0.55)))}, ${noseLenN}+${barrelLenN}-0.4, segs=48, z0=(0-${barrelLenN}+0.55))`,
  );
  s.let(`${body} | cut(${pocket}) | cut(${front}) | cut(${through})`, "shell");

  const nutLen = 13.2;
  const nutZ0 = noseLen - 1.2 - nutLen;
  const shellCode = s.code();
  const nutScript = new Script();
  nutScript.note("Coupling nut. Internal triple-start, one lead. r_outer is the nut OD.");
  const nutOuter = nutScript.bind("r_outer", spec.nutOd / 2);
  const nutCrest = nutScript.bind("r_crest", spec.intCrestR + c);
  const nutRoot = nutScript.bind("r_root", spec.intRootR + c);
  const nutLead = nutScript.bind("lead", spec.lead);
  const nutZ = nutScript.bind("z0", nutZ0);
  const nutLenN = nutScript.bind("length", nutLen);
  let nut = addTripleFemale(nutScript, {
    z0: nutZ,
    length: nutLenN,
    rCrest: nutCrest,
    rRoot: nutRoot,
    rOuter: nutOuter,
    lead: nutLead,
    lengthNum: nutLen,
    leadNum: spec.lead,
  });
  const grip = nutScript.let(
    `box(1.15, 2.6, ${nutLenN}*0.7, at=(${nutOuter}-0.2,0,${nutZ}+${nutLenN}/2))`,
  );
  const grips = nutScript.let(`${grip} | radial(18, axis=z)`);
  nutScript.let(`${nut} | cut(${grips})`, "nut");
  return { shell: shellCode, nut: nutScript.code(), shellKnobs: s.knobs, nutKnobs: nutScript.knobs, accThreadZ: zRear + 0.4 };
}

function receptacleCode(opt, d) {
  const { spec, c, boreR, insertR, setback, noseLen } = d;
  const s = new Script();
  const flangeT = 3.15;
  const rearLen = 8.2;
  const midLen = 4.2;
  const threadLen = 8;
  const accLen = 7.2;
  const threadZ1 = -1;
  const threadZ0 = threadZ1 - threadLen;
  const flangeZ1 = threadZ0 - midLen;
  const flangeZ0 = flangeZ1 - flangeT;
  const rearZ0 = flangeZ0 - rearLen;
  const accZ0 = rearZ0 - accLen;
  const barrelR = Math.max(4, Math.min(spec.panelBore / 2 - 0.45, spec.extRootR - 0.4));
  const extRoot = spec.extRootR - c;
  const extCrest = spec.extCrestR - c;
  s.note(opt.style === "wall" ? "Wall receptacle, D38999/20. Millimeters. flange is the square plate." : "Jam-nut receptacle, D38999/24. Millimeters. jam_major is the panel thread.");
  s.note("Change the knobs. clearance opens the mating thread and the accessory thread.");
  const clearance = s.bind("clearance", c);
  const rootN = s.bind("r_root", extRoot);
  const crestN = s.bind("r_crest", extCrest);
  const leadN = s.bind("lead", spec.lead);
  const accMajor = s.bind("acc_major", spec.accMajor);

  const thread = addTripleMale(s, {
    z0: threadZ0,
    length: threadLen,
    rRoot: rootN,
    rCrest: crestN,
    lead: leadN,
    rRootNum: extRoot,
    leadNum: spec.lead,
    lengthNum: threadLen,
    z0Num: threadZ0,
    segs: 36,
  });
  const lip = s.let(`cyl(${n(Math.min(extRoot - 0.15, boreR + 1.55))}, ${n(1.15)}, segs=72, z0=${n(threadZ1 - 0.35)})`);
  const mid = s.let(
    `cyl(${n(Math.min(extRoot - 0.05, Math.max(barrelR, boreR + 1.25)))}, ${n(threadZ0 - flangeZ1 + 0.15)}, segs=72, z0=${n(flangeZ1)})`,
  );
  let body = s.let(`${thread} | add(${lip}) | add(${mid})`);

  let panelShift = flangeZ1;
  let jamNutShift = 0;
  if (opt.style === "wall") {
    const flangeN = s.bind("flange", spec.flange);
    const fl = s.let(
      `box(${flangeN}, ${flangeN}, ${n(flangeT + 0.02)}, at=(0,0,${n((flangeZ0 + flangeZ1) / 2)}))`,
    );
    body = s.let(`${body} | add(${fl})`);
    body = cutFlangeHoles(s, body, spec, flangeZ0, flangeZ1, opt.slotted);
  } else {
    const jamLen = 6.2;
    const jamZ1 = flangeZ1;
    const jamZ0 = jamZ1 - jamLen;
    jamNutShift = jamZ0 + 0.8;
    panelShift = jamZ0 + 2.2;
    const jam = addMetricMale(s, jamZ0 + 0.15, jamLen - 0.35, spec.jamMajor, c);
    body = s.let(`${body} | add(${jam})`);
    const gap = spec.jamFlat / 2 - 0.25;
    const reach = spec.jamMajor / 2 + 3;
    const flatA = s.let(
      `box(${n(spec.jamMajor + 6)}, ${n(reach)}, ${n(jamLen + 0.6)}, at=(0,${n(gap + reach / 2)},${n((jamZ0 + jamZ1) / 2)}))`,
    );
    const flatB = s.let(
      `box(${n(spec.jamMajor + 6)}, ${n(reach)}, ${n(jamLen + 0.6)}, at=(0,${n(-(gap + reach / 2))},${n((jamZ0 + jamZ1) / 2)}))`,
    );
    body = s.let(`${body} | cut(${flatA}) | cut(${flatB})`);
    const shoulder = s.let(`cyl(${n(spec.jamPanel / 2 - 0.35)}, ${n(1.6)}, segs=64, z0=${n(jamZ1 - 0.25)})`);
    body = s.let(`${body} | add(${shoulder})`);
  }

  const rear = s.let(`cyl(${n(barrelR)}, ${n(flangeZ0 - rearZ0 + 0.15)}, segs=64, z0=${n(rearZ0)})`);
  const acc = addMetricMale(s, accZ0 + 0.15, accLen - 0.4, accMajor, clearance);
  body = s.let(`${body} | add(${rear}) | add(${acc})`);

  const tooth = s.let(
    `box(0.7, 1.15, 1.5, at=(${n(extCrest + 0.05)},0,${n(threadZ0 - 0.7)}))`,
  );
  const teeth = s.let(`${tooth} | radial(${spec.teeth}, axis=z)`);
  body = s.let(`${body} | add(${teeth})`);

  const exitR = wireExitR(spec, boreR, c);
  const front = s.let(
    `cyl(${n(boreR)}, ${n(0.5 - (rearZ0 + 0.2))}, segs=56, z0=${n(rearZ0 + 0.2)})`,
  );
  const through = s.let(
    `cyl(${n(exitR)}, ${n(rearZ0 + 1.4 - (accZ0 - 0.4))}, segs=48, z0=${n(accZ0 - 0.4)})`,
  );
  const pocket = s.let(`cyl(${n(insertR + 0.14)}, ${n(3.9)}, segs=48, z0=${n(-setback - 3.8)})`);
  body = s.let(`${body} | cut(${front}) | cut(${through}) | cut(${pocket})`);
  const angles = [0, ...keyAngles(opt.size, opt.keying)];
  let ways = null;
  for (let i = 0; i < angles.length; i++) {
    const way = s.let(
      keySolid(angles[i], (i === 0 ? 20 : 13), boreR - 1.1, boreR + 2.1 + c, -(noseLen + 1.2), 0.6, false),
    );
    ways = ways ? s.let(`${ways} | add(${way})`) : way;
  }
  s.let(`${body} | cut(${ways})`, "shell");
  let jamnut = null;
  if (opt.style === "jam") {
    const nutT = 3.4;
    const hexR = spec.jamHex / Math.sqrt(3);
    const crest = spec.jamMajor / 2 - 0.62 + c;
    const root = spec.jamMajor / 2 + 0.08 + c;
    const js = new Script();
    js.note("Jam nut, D38999/28 style. across_flats is the hex. Thread is the panel thread.");
    const across = js.bind("across_flats", spec.jamHex);
    const jamMajor = js.bind("jam_major", spec.jamMajor);
    const fit = js.bind("clearance", c);
    const hex = js.let(`cyl(${across}/sqrt(3), ${n(nutT)}, segs=6, z0=0)`);
    const cutter = js.let(
      `thread(r_minor=(${jamMajor}/2 - 0.62 + ${fit}), r_major=(${jamMajor}/2 + 0.08 + ${fit}), pitch=1, turns=${n(nutT + 0.4)}, segs=20, z0=-0.2)`,
    );
    js.let(`${hex} | cut(${cutter}) | move(0,0,${n(jamNutShift)})`, "jamnut");
    jamnut = js.code();
  }

  return { shell: s.code(), jamnut, accThreadZ: accZ0 + 0.45, panelShift, jamNutShift };
}

function insertCode(opt, d) {
  const { arr, c, insertR, setback } = d;
  const s = new Script();
  const t = 3.6;
  s.note("Insert. Contact coordinates are MIL-STD-1560, millimeters, looking at the mating face.");
  s.note("insert_r is the disk. A socket insert mirrors X so it faces the pin insert.");
  const insertN = s.bind("insert_r", Math.min(insertR, Math.max(insertR, 2)));
  const thick = s.bind("thickness", t);
  const face = s.bind("face_z", -setback);
  const faceZ = -setback;
  const mirror = opt.gender === "S";
  const holeExtra = opt.gender === "S" ? 0.55 : 0.32;
  let body = s.let(`cyl(${insertN}, ${thick}, segs=64, z0=(${face}-${thick}))`);
  const groups = new Map();
  const pins = [];
  let maxR = 2;
  for (const ct of arr.contacts) {
    const x = mirror ? -ct.x : ct.x;
    const y = ct.y;
    const pin = PIN_DIA[ct.size] ?? 1;
    maxR = Math.max(maxR, Math.hypot(x, y) + pin / 2);
    const hr = Math.max(0.45, (pin + holeExtra + c * 0.45) / 2);
    const key = hr.toFixed(3);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push([x, y]);
    if (opt.gender === "P" && opt.printedPins) pins.push([x, y, Math.max(0.35, (pin - 0.22 - c * 0.35) / 2)]);
  }
  const r = Math.min(insertR, Math.max(maxR + 1.05, 2));
  body = s.let(`cyl(${n(r)}, ${thick}, segs=64, z0=(${face}-${thick}))`);
  for (const [hr, pts] of groups) {
    const segs = Number(hr) >= 1 ? 20 : 14;
    body = s.let(
      `${body} | cut(cyl(${hr}, ${n(t + 0.7)}, segs=${segs}, z0=${n(faceZ - t - 0.35)}), at=${atList(pts)})`,
    );
  }
  if (pins.length) {
    const byR = new Map();
    for (const [x, y, pr] of pins) {
      const key = pr.toFixed(3);
      if (!byR.has(key)) byR.set(key, []);
      byR.get(key).push([x, y]);
    }
    const len = Math.min(1.35, setback - 0.55);
    if (len > 0.4) {
      for (const [pr, pts] of byR) {
        body = s.let(`${body} | add(cyl(${pr}, ${n(len)}, segs=12, z0=${n(faceZ)}), at=${atList(pts)})`);
      }
    }
  }
  s.let(body, "insert");
  return s.code();
}

// AS85049/38 straight cable-clamp envelope, millimeters (max).
// od: self-locking coupling diameter. len: coupling face to end of the saddles.
// entry: largest cable the clamp is allowed to close on.
const CLAMP = {
  9: { od: 21.8, len: 33.3, entry: 5.9 },
  11: { od: 25.0, len: 33.3, entry: 5.9 },
  13: { od: 29.4, len: 38.4, entry: 8.3 },
  15: { od: 32.5, len: 39.4, entry: 11.6 },
  17: { od: 35.7, len: 43.4, entry: 15.6 },
  19: { od: 38.5, len: 46.0, entry: 16.1 },
  21: { od: 41.7, len: 48.5, entry: 17.7 },
  23: { od: 44.9, len: 51.0, entry: 20.9 },
  25: { od: 48.0, len: 53.5, entry: 21.7 },
};

function backshellCode(opt, spec, c, shift) {
  const s = new Script();
  const env = CLAMP[spec.size];
  const entryMax = env.entry;
  const entryMin = Math.max(2.4, entryMax * 0.42);
  const cable = Math.max(entryMin, Math.min(opt.cableDiameter, entryMax));
  const nutLen = Math.min(10.5, env.len * 0.28);
  const nutR = env.od / 2;
  const crest = spec.accMajor / 2 - 0.62 + c;
  const root = spec.accMajor / 2 + 0.08 + c;
  const boreR = Math.min(crest - 0.45, Math.max(cable / 2 + 0.8, spec.accMajor / 2 - 1.7));
  s.note("Backshell. Threads onto the accessory thread. Millimeters. Coupling face at z = 0.");
  s.note("cable is the saddle opening. coupling_od is the AS85049/38 envelope.");
  const cableN = s.bind("cable", cable);
  const odN = s.bind("coupling_od", env.od);
  const accN = s.bind("acc_major", spec.accMajor);
  const fitN = s.bind("clearance", c);
  const nutLenN = s.bind("nut_len", nutLen);
  let nut = s.let(`cyl(${odN}/2, ${nutLenN}, segs=64, z0=(0-${nutLenN}))`);
  const cutter = s.let(
    `thread(r_minor=(${accN}/2 - 0.62 + ${fitN}), r_major=(${accN}/2 + 0.08 + ${fitN}), pitch=1, turns=${n(nutLen + 0.35)}, segs=20, z0=(0-${nutLenN}-0.15))`,
  );
  nut = s.let(`${nut} | cut(${cutter})`);
  const groove = s.let(
    `box(1.05, 1.7, ${n(nutLen * 0.62)}, at=(${n(nutR - 0.15)},0,${n(-nutLen * 0.55)}))`,
  );
  const knurl = s.let(`${groove} | radial(22, axis=z)`);
  nut = s.let(`${nut} | cut(${knurl})`);
  const nutBore = s.let(`cyl(${n(boreR)}, ${n(nutLen + 0.8)}, segs=36, z0=${n(-nutLen - 0.4)})`);
  nut = s.let(`${nut} | cut(${nutBore})`);

  const neckR = Math.min(nutR - 1.4, spec.accMajor / 2 + 1.3);
  const neckLen = opt.backshell === "elbow90" ? neckR + 5 : opt.backshell === "elbow45" ? 8 : 4.2;
  let neck = s.let(`cyl(${n(neckR)}, ${n(neckLen + 0.5)}, segs=40, z0=${n(-nutLen - neckLen)})`);
  const neckBore = s.let(`cyl(${n(boreR)}, ${n(neckLen + 1)}, segs=32, z0=${n(-nutLen - neckLen - 0.4)})`);
  neck = s.let(`${neck} | cut(${neckBore})`);
  let body = s.let(`${nut} | add(${neck})`);

  const saddleT = 4.2;
  const gap = cable;
  const half = gap / 2 + saddleT / 2;
  const saddleW = Math.min(env.od - 1.6, Math.max(cable + 18, env.od * 0.82));

  if (opt.backshell === "straight") {
    const armLen = env.len - nutLen - neckLen + 1.2;
    const z0 = -nutLen - neckLen + 1.4;
    const z1 = z0 - armLen;
    const zc = (z0 + z1) / 2;
    const top = s.let(`box(${n(saddleW)}, ${n(saddleT)}, ${n(armLen)}, at=(0,${cableN}/2+${n(saddleT / 2)},${n(zc)}))`);
    const bot = s.let(`box(${n(saddleW)}, ${n(saddleT)}, ${n(armLen)}, at=(0,0-${cableN}/2-${n(saddleT / 2)},${n(zc)}))`);
    body = s.let(`${body} | add(${top}) | add(${bot})`);
    const screwX = cable / 2 + 2.4;
    const screwZ = z1 + Math.min(7, armLen * 0.28);
    body = addClampScrews(s, body, "y", screwX, screwZ, half, saddleT);
    s.let(`${body} | move(0,0,${n(shift)})`, "backshell");
    return s.code();
  }

  if (opt.backshell === "boot") {
    const coneLen = Math.max(14, env.len * 0.55);
    const cone = s.let(`cone(${n(boreR + 4.2)}, ${n(cable / 2 + 1.5)}, ${n(coneLen)}, z0=${n(-coneLen)})`);
    const hole = s.let(`cyl(${n(cable / 2)}, ${n(coneLen + 0.8)}, segs=28, z0=${n(-coneLen - 0.4)})`);
    const shell = s.let(`${cone} | cut(${hole}) | move(0,0,${n(-nutLen - neckLen + 0.6)})`);
    s.let(`${body} | add(${shell}) | move(0,0,${n(shift)})`, "backshell");
    return s.code();
  }

  const bend = opt.backshell === "elbow45" ? 45 : 90;
  const outlet = elbowOutlet(s, {
    boreR,
    cable,
    bend,
    neckR,
    zJoint: -nutLen - neckLen + 2.6,
    saddleW,
    saddleT,
    half,
  });
  body = s.let(`${body} | add(${outlet.solid})`);
  if (outlet.hole) {
    const outletHole = s.let(outlet.hole);
    body = s.let(`${body} | cut(${outletHole})`);
  }
  body = addClampScrews(s, body, outlet.axis, outlet.side, outlet.fixed, half, saddleT);
  s.let(`${body} | move(0,0,${n(shift)})`, "backshell");
  return s.code();
}

function addClampScrews(s, body, axis, side, fixed, span, thick) {
  let next = body;
  for (const pos of [-side, side]) {
    const shankAt = axis === "y" ? `(${n(pos)},0,${n(fixed)})` : `(0,${n(fixed)},${n(pos)})`;
    const headAt =
      axis === "y"
        ? `(${n(pos)},${n(span + thick / 2 + 0.7)},${n(fixed)})`
        : `(${n(span + thick / 2 + 0.7)},${n(fixed)},${n(pos)})`;
    const shank = s.let(
      `cyl(1.25, ${n(span * 2 + thick + 1.2)}, segs=12, axis=${axis}, at=${shankAt})`,
    );
    const head = s.let(`cyl(2.15, 2.1, segs=6, axis=${axis}, at=${headAt})`);
    next = s.let(`${next} | add(${shank}) | add(${head})`);
  }
  return next;
}

function elbowOutlet(s, o) {
  const { boreR, cable, bend, neckR, zJoint, saddleW, saddleT, half } = o;
  const armLen = Math.max(16, cable + 12);
  if (bend === 90) {
    const run = neckR * 1.35;
    const barrel = s.let(
      `cyl(${n(neckR - 0.7)}, ${n(run)}, segs=36, axis=y, at=(0,${n(run * 0.18)},${n(zJoint)}))`,
    );
    const y0 = run * 0.42;
    const y1 = y0 + armLen;
    const yc = (y0 + y1) / 2;
    const top = s.let(
      `box(${n(saddleT)}, ${n(armLen)}, ${n(saddleW)}, at=(${n(half)},${n(yc)},${n(zJoint)}))`,
    );
    const bot = s.let(
      `box(${n(saddleT)}, ${n(armLen)}, ${n(saddleW)}, at=(${n(-half)},${n(yc)},${n(zJoint)}))`,
    );
    const solid = s.let(`${barrel} | add(${top}) | add(${bot})`);
    return {
      solid,
      axis: "x",
      side: Math.min(saddleW / 2 - 2.4, cable / 2 + 2.4),
      fixed: y1 - 5,
      hole: `cyl(${n(boreR)}, ${n(run + armLen)}, segs=28, axis=y, at=(0,${n(run * 0.2 + armLen * 0.35)},${n(zJoint)}))`,
    };
  }
  const bendR = boreR * 2.1 + 8;
  const outer = s.let(
    `arc_tube(center=(0,0,${n(zJoint)}), rx=${n(bendR)}, rz=${n(bendR)}, start=-90, end=-45, r=${n(boreR + 2.2)})`,
  );
  const inner = s.let(
    `arc_tube(center=(0,0,${n(zJoint)}), rx=${n(bendR)}, rz=${n(bendR)}, start=-100, end=-38, r=${n(boreR)})`,
  );
  let solid = s.let(`${outer} | cut(${inner}) | rot(0,0,90)`);
  const endY = bendR * Math.sin((45 * Math.PI) / 180);
  const endZ = zJoint - bendR * (1 - Math.cos((45 * Math.PI) / 180));
  const top = s.let(
    `box(${n(saddleT)}, ${n(armLen)}, ${n(saddleW)}, at=(${n(half)},${n(endY + armLen / 2)},${n(endZ)}))`,
  );
  const bot = s.let(
    `box(${n(saddleT)}, ${n(armLen)}, ${n(saddleW)}, at=(${n(-half)},${n(endY + armLen / 2)},${n(endZ)}))`,
  );
  solid = s.let(`${solid} | add(${top}) | add(${bot})`);
  return { solid, axis: "x", side: cable / 2 + 2.2, fixed: endY + armLen - 5 };
}

function panelCode(opt, spec, shift) {
  const s = new Script();
  const t = 3.2;
  if (opt.style === "jam") {
    const side = spec.jamHex + 16;
    const plate = s.let(`box(${n(side)}, ${n(side)}, ${n(t)}, z0=${n(-t)})`);
    const bore = s.let(`cyl(${n(spec.jamPanel / 2)}, ${n(t + 0.8)}, segs=48, z0=${n(-t - 0.4)})`);
    s.let(`${plate} | cut(${bore}) | move(0,0,${n(shift)})`, "panel");
    return s.code();
  }
  const side = spec.flange + 12;
  let plate = s.let(`box(${n(side)}, ${n(side)}, ${n(t)}, z0=${n(-t)})`);
  const bore = s.let(`cyl(${n(spec.panelBore / 2)}, ${n(t + 0.8)}, segs=48, z0=${n(-t - 0.4)})`);
  plate = s.let(`${plate} | cut(${bore})`);
  plate = cutFlangeHoles(s, plate, spec, -t, 0, opt.slotted);
  s.let(`${plate} | move(0,0,${n(shift)})`, "panel");
  return s.code();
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
  const d = layoutOf(opt);
  const { spec } = d;
  const sources = [];
  let accThreadZ = 0;
  let panelShift = 0;
  if (opt.style === "plug") {
    const built = plugCode(opt, d);
    accThreadZ = built.accThreadZ;
    sources.push({ id: "shell", label: "Plug shell", filename: `${opt.pn}-shell.forma`, code: built.shell });
    sources.push({ id: "nut", label: "Coupling nut", filename: `${opt.pn}-coupling-nut.forma`, code: built.nut });
  } else {
    const built = receptacleCode(opt, d);
    accThreadZ = built.accThreadZ;
    panelShift = built.panelShift;
    sources.push({
      id: "shell",
      label: opt.style === "jam" ? "Jam-nut receptacle" : "Wall-mount receptacle",
      filename: `${opt.pn}-shell.forma`,
      code: built.shell,
    });
    if (built.jamnut) sources.push({ id: "jamnut", label: "Jam nut", filename: `${opt.pn}-jam-nut.forma`, code: built.jamnut });
  }
  sources.push({
    id: "insert",
    label: opt.gender === "P" ? "Pin insert" : "Socket insert",
    filename: `${opt.pn}-insert.forma`,
    code: insertCode(opt, d),
  });
  if (opt.backshell !== "none") {
    const kind = opt.backshell;
    sources.push({
      id: "backshell",
      label: kind === "straight" ? "Straight clamp" : kind === "elbow45" ? "45° backshell" : kind === "elbow90" ? "90° backshell" : "Boot adapter",
      filename: `${opt.pn}-backshell.forma`,
      code: backshellCode(opt, spec, d.c, accThreadZ - 0.35),
    });
  }
  if (opt.panel) {
    sources.push({ id: "panel", label: "Panel template", filename: `${opt.pn}-panel.forma`, code: panelCode(opt, spec, panelShift) });
  }
  return sources;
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

/** Forma titles the sheet in meters. The scripts are millimeters, so relabel the sheet. */
function relabelDrawing(svg, title) {
  return svg
    .replaceAll(" m</text>", " mm</text>")
    .replaceAll(" m^3", " mm^3")
    .replace(/PART: [^<]+/, `PART: ${xmlText(title)}`);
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
      detail: `${spec.jamCallout}. Shell flats ${mm(spec.jamFlat)} mm. Drawing ${mm(x)} × ${mm(y)} mm.`,
      ok: null,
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

export async function buildConnector(opt, signal, hooks) {
  aborted(signal);
  const d = layoutOf(opt);
  const { spec } = d;
  const draw = Boolean(hooks?.draw);
  const parts = [];
  const take = async (code, id, label, filename) => {
    aborted(signal);
    const made = await evalPart(code, id, draw);
    aborted(signal);
    if (draw) {
      hooks.onSheet(
        finishSheet(
          { id, label, filename: filename.replace(/\.stl$/, ".svg") },
          made.svg,
          opt,
          spec,
        ),
      );
      return;
    }
    parts.push({ id, label, filename, ...made });
  };

  let accThreadZ = 0;
  let panelShift = 0;
  if (opt.style === "plug") {
    const built = plugCode(opt, d);
    accThreadZ = built.accThreadZ;
    await take(built.shell, "shell", "Plug shell", `${opt.pn}-shell.stl`);
    await take(built.nut, "nut", "Coupling nut", `${opt.pn}-coupling-nut.stl`);
  } else {
    const built = receptacleCode(opt, d);
    accThreadZ = built.accThreadZ;
    panelShift = built.panelShift;
    const label = opt.style === "jam" ? "Jam-nut receptacle" : "Wall-mount receptacle";
    await take(built.shell, "shell", label, `${opt.pn}-shell.stl`);
    if (built.jamnut) await take(built.jamnut, "jamnut", "Jam nut", `${opt.pn}-jam-nut.stl`);
  }

  await take(
    insertCode(opt, d),
    "insert",
    opt.gender === "P" ? "Pin insert" : "Socket insert",
    `${opt.pn}-insert.stl`,
  );

  if (opt.backshell !== "none") {
    await take(
      backshellCode(opt, spec, d.c, accThreadZ - 0.35),
      "backshell",
      opt.backshell === "straight"
        ? "Straight backshell"
        : opt.backshell === "elbow45"
          ? "45° backshell"
          : opt.backshell === "elbow90"
            ? "90° backshell"
            : "Boot adapter",
      `${opt.pn}-backshell.stl`,
    );
  }

  if (opt.panel) {
    await take(panelCode(opt, spec, panelShift), "panel", "Panel template", `${opt.pn}-panel.stl`);
  }

  return { spec, boreR: d.boreR, insertR: d.insertR, noseLen: d.noseLen, parts };
}

function couponScripts(opt) {
  const spec = shellSpec(opt.size);
  const c = Math.max(0, Math.min(0.4, Number(opt.clearance) || 0));
  const len = spec.lead + 1.1;
  const male = new Script();
  male.note("External triple-start coupon. One lead. Millimeters.");
  const mRoot = male.bind("r_root", spec.extRootR - c);
  const mCrest = male.bind("r_crest", spec.extCrestR - c);
  const mLead = male.bind("lead", spec.lead);
  const m = addTripleMale(male, {
    z0: 0.2,
    length: len - 0.4,
    rRoot: mRoot,
    rCrest: mCrest,
    lead: mLead,
    rRootNum: spec.extRootR - c,
    leadNum: spec.lead,
    lengthNum: len - 0.4,
    z0Num: 0.2,
    segs: 36,
  });
  male.let(m, "coupon");
  const female = new Script();
  female.note("Internal triple-start coupon. r_outer is the nut outside radius.");
  const fCrest = female.bind("r_crest", spec.intCrestR + c);
  const fRoot = female.bind("r_root", spec.intRootR + c);
  const fOuter = female.bind("r_outer", spec.nutOd / 2);
  const fLead = female.bind("lead", spec.lead);
  const fLen = female.bind("length", len);
  const f = addTripleFemale(female, {
    z0: 0,
    length: fLen,
    rCrest: fCrest,
    rRoot: fRoot,
    rOuter: fOuter,
    lead: fLead,
    lengthNum: len,
    leadNum: spec.lead,
    segs: 36,
  });
  female.let(f, "coupon");
  return { male: male.code(), female: female.code() };
}

export function couponSources(opt) {
  const built = couponScripts(opt);
  return [
    { id: "coupon-male", label: "External thread coupon", filename: `${opt.pn}-thread-external.forma`, code: built.male },
    { id: "coupon-female", label: "Internal thread coupon", filename: `${opt.pn}-thread-internal.forma`, code: built.female },
  ];
}

export async function buildCoupon(opt, signal, hooks) {
  aborted(signal);
  const draw = Boolean(hooks?.draw);
  const spec = shellSpec(opt.size);
  const { male, female } = couponScripts(opt);
  const emit = async (code, id, label, filename) => {
    aborted(signal);
    const made = await evalPart(code, "coupon", draw);
    aborted(signal);
    if (draw) {
      hooks.onSheet(
        finishSheet({ id, label, filename: filename.replace(/\.stl$/, ".svg") }, made.svg, opt, spec),
      );
      return null;
    }
    return { id, label, filename, ...made };
  };
  const malePart = await emit(male, "coupon-male", "External thread coupon", `${opt.pn}-thread-external.stl`);
  const femalePart = await emit(female, "coupon-female", "Internal thread coupon", `${opt.pn}-thread-internal.stl`);
  if (draw) return [];
  return [malePart, femalePart];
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
