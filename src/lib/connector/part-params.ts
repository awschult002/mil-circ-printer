// Parameter values for each part script, from the size tables in spec.ts.
// The scripts in src/sculta/parts hold all the geometry. This file only decides the numbers
// that go in each script's @params block, and fills them in.

import inserts from "../../data/inserts.json" with { type: "json" };
import { shellSpec, keyAngles, KEY_WIDTHS, JAM_FACE_TO_NUT, PIN_DIA } from "./spec.ts";
import type { KeyLetter, ShellSize, ShellSpec } from "./spec.ts";
import { scultaLibrary, scultaParts } from "../../sculta/sources.ts";

/** The build choices the parameters depend on (a subset of BuildOptions). */
export interface PartOptions {
  size: ShellSize;
  style: "plug" | "wall" | "jam";
  arrangementId: string;
  gender: "P" | "S";
  keying: KeyLetter;
  clearance: number;
  backshell: "none" | "straight" | "elbow45" | "elbow90" | "boot";
  cableDiameter: number;
  printedPins: boolean;
  slotted: boolean;
}

/** A point list for an `at=` parameter, (x, y, z) in mm. */
export type Points = [number, number, number][];
/** Parameter values for one script's @params block. */
export type Params = Record<string, number | Points>;

interface Arrangement {
  shell: number;
  service: string;
  contacts: { id: string; x: number; y: number; size: string }[];
}
const INSERTS = inserts as Record<string, Arrangement>;

// ---------- Layout constants shared by several parts (mm) ----------

/** Plug nose length. The keys on it must be at least KEY_WIDTHS.keyLengthMin long. */
export const PLUG_NOSE_LEN = 8;
/** Receptacle insert face below the mating face. Leaves room for the plug nose. */
export const RECEPTACLE_INSERT_DEPTH = 8.5;
export const INSERT_THICKNESS = 3.6;
export const ACC_THREAD_LEN = 7.2;
export const PLUG_BARREL_LEN = 6;
export const WALL_LENGTH = 31;
export const JAM_LENGTH = 32;
/** Jam receptacle: mating face to the flange front (at most 22.61 in the Glenair sheet). */
export const JAM_FACE_TO_FLANGE = 22;
/** Jam receptacle flange thickness. Not in the public sheets; chosen to print well. */
export const JAM_FLANGE_THICKNESS = 2.4;
export const PANEL_THICKNESS = 3.2;

/** AS85049/38 straight cable clamp envelope, mm (max). Not checked against the standard. */
export const CLAMP: Record<ShellSize, { od: number; len: number; entry: number }> = {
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

const mid = (a: number, b: number) => (a + b) / 2;

export function clearanceOf(opt: { clearance: number }): number {
  return Math.max(0, Math.min(0.4, Number(opt.clearance) || 0));
}

function couplingThread(spec: ShellSpec, which: "external" | "internal") {
  const t = which === "external" ? spec.extThread : spec.intThread;
  return {
    thread_major: t.major,
    thread_pitch_dia: t.pitch,
    thread_minor: t.minor,
    pitch: spec.pitch,
    lead: spec.lead,
  };
}

function keyParams(opt: PartOptions) {
  const [a, b, c, d] = keyAngles(opt.size, opt.keying);
  return { key_a: a, key_b: b, key_c: c, key_d: d };
}

// ---------- Where each part sits in the shared frame ----------
// Every part of one connector half shares a frame: Z = 0 is the mating plane, +Z points
// out of the mating face. These say where the parts that stack on the shell go.

/** Z of the accessory thread's front end, where a backshell's coupling face sits. */
export function backshellMountZ(opt: PartOptions): number {
  if (opt.style === "plug") return -PLUG_BARREL_LEN;
  if (opt.style === "jam") return -JAM_LENGTH + ACC_THREAD_LEN;
  // The wall panel sits right behind the flange, so the backshell goes behind the panel.
  const spec = shellSpec(opt.size);
  return -(spec.faceToFlange + spec.flangeThickness + PANEL_THICKNESS + 0.2);
}

function insertFaceZ(opt: PartOptions): number {
  return opt.style === "plug" ? PLUG_NOSE_LEN - 0.5 : -RECEPTACLE_INSERT_DEPTH;
}

// ---------- Parameters per part ----------

export function plugShellParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    clearance: clearanceOf(opt),
    nose_dia: spec.plugNose,
    nose_bore: spec.plugBore,
    key_dia: spec.plugKeyDia,
    main_key_w: mid(...KEY_WIDTHS.mainKey),
    minor_key_w: mid(...KEY_WIDTHS.minorKey),
    ...keyParams(opt),
    nose_len: PLUG_NOSE_LEN,
    nut_minor: spec.intThread.minor,
    barrel_len: PLUG_BARREL_LEN,
    acc_major: spec.accMajor,
    acc_len: ACC_THREAD_LEN,
    insert_t: INSERT_THICKNESS,
  };
}

export function couplingNutParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    clearance: clearanceOf(opt),
    outer_dia: spec.nutOd,
    ...couplingThread(spec, "internal"),
    nose_dia: spec.plugNose,
    acc_major: spec.accMajor,
  };
}

function receptacleFront(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    clearance: clearanceOf(opt),
    ...couplingThread(spec, "external"),
    bore_dia: spec.recBore,
    keyway_dia: spec.recKeywayDia,
    main_keyway_w: mid(...KEY_WIDTHS.mainKeyway),
    minor_keyway_w: mid(...KEY_WIDTHS.minorKeyway),
    ...keyParams(opt),
    acc_major: spec.accMajor,
    acc_len: ACC_THREAD_LEN,
    insert_depth: RECEPTACLE_INSERT_DEPTH,
    insert_t: INSERT_THICKNESS,
  };
}

export function wallReceptacleParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    ...receptacleFront(opt),
    face_to_flange: spec.faceToFlange,
    flange_t: spec.flangeThickness,
    flange_sq: spec.flange,
    hole_outer: spec.holeSpacingFront,
    // Round holes sit at C. Slots run on the diagonals from D out to C.
    hole_inner: opt.slotted ? spec.holeSpacingRear : spec.holeSpacingFront,
    hole_w: spec.slotW,
    overall_len: WALL_LENGTH,
  };
}

export function jamReceptacleParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    ...receptacleFront(opt),
    jam_major: spec.jamMajor,
    jam_flat: spec.jamFlat,
    face_to_flange: JAM_FACE_TO_FLANGE,
    flange_dia: spec.jamFlange,
    flange_t: JAM_FLANGE_THICKNESS,
    overall_len: JAM_LENGTH,
  };
}

/** Front face of the jam panel: the panel sits directly in front of the flange. */
function jamPanelFrontZ(spec: ShellSpec): number {
  return -JAM_FACE_TO_FLANGE + spec.jamPanelThickness;
}

export function jamNutParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  return {
    clearance: clearanceOf(opt),
    across_flats: spec.jamHex,
    jam_major: spec.jamMajor,
    nut_top: -mid(...JAM_FACE_TO_NUT),
    nut_bottom: jamPanelFrontZ(spec),
  };
}

export function panelParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  if (opt.style === "jam") {
    return {
      plate_size: spec.jamFlange + 10,
      cutout_dia: spec.jamPanel,
      cutout_flats: spec.jamPanelFlat,
      thickness: spec.jamPanelThickness,
      panel_z: jamPanelFrontZ(spec),
    };
  }
  return {
    flange_sq: spec.flange,
    panel_bore: spec.panelBore,
    hole_spacing: spec.holeSpacingFront,
    hole_dia: spec.slotW,
    thickness: PANEL_THICKNESS,
    panel_z: -(spec.faceToFlange + spec.flangeThickness),
  };
}

const CONTACT_GROUPS = ["22D", "20", "16", "12", "10", "8"];

export function insertParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  const arr = INSERTS[opt.arrangementId];
  if (!arr || arr.shell !== opt.size) throw new Error("Insert does not match shell size");
  const c = clearanceOf(opt);
  const insertDia = opt.style === "plug" ? spec.plugBore : spec.recBore;
  const mirror = opt.gender === "S";
  const printPins = opt.gender === "P" && opt.printedPins;
  const cavities: Record<string, Points> = Object.fromEntries(CONTACT_GROUPS.map((g) => [g, []]));
  for (const ct of arr.contacts) {
    if (!(ct.size in cavities))
      throw new Error(`Contact size ${ct.size} has no cavity in insert.sculta`);
    const x = mirror ? -ct.x : ct.x;
    const reach = Math.hypot(x, ct.y) + PIN_DIA[ct.size] / 2 + 0.5;
    if (reach > insertDia / 2 - c)
      throw new Error(`Contact ${ct.id} does not fit inside the insert`);
    cavities[ct.size].push([x, ct.y, 0]);
  }
  const params: Params = {
    clearance: c,
    insert_dia: insertDia,
    thickness: INSERT_THICKNESS,
    face_z: insertFaceZ(opt),
    hole_extra: opt.gender === "S" ? 0.55 : 0.32,
    pin_len: 1.35,
  };
  // A printed pin stands on solid insert, so a contact gets either a cavity or a pin.
  for (const g of CONTACT_GROUPS) {
    const key = g.toLowerCase();
    params[`cavities_${key}`] = printPins ? [] : cavities[g];
    params[`pins_${key}`] = printPins ? cavities[g] : [];
  }
  return params;
}

export function backshellParams(opt: PartOptions): Params {
  const spec = shellSpec(opt.size);
  const env = CLAMP[opt.size];
  const cable = Math.max(
    Math.max(2.4, env.entry * 0.42),
    Math.min(Number(opt.cableDiameter) || 0, env.entry),
  );
  const base = {
    clearance: clearanceOf(opt),
    acc_major: spec.accMajor,
    coupling_od: env.od,
    cable,
    mount_z: backshellMountZ(opt),
  };
  if (opt.backshell === "elbow45" || opt.backshell === "elbow90") {
    return { ...base, bend: opt.backshell === "elbow45" ? 45 : 90 };
  }
  return { ...base, overall_len: env.len };
}

export function couponParams(
  opt: { size: ShellSize; clearance: number },
  which: "external" | "internal",
): Params {
  const spec = shellSpec(opt.size);
  const length = spec.lead + 1.1;
  if (which === "external")
    return { clearance: clearanceOf(opt), ...couplingThread(spec, "external"), length };
  return {
    clearance: clearanceOf(opt),
    ...couplingThread(spec, "internal"),
    outer_dia: spec.nutOd,
    length,
  };
}

// ---------- Filling a script ----------

function num(v: number): string {
  if (!Number.isFinite(v)) throw new Error("A dimension was not a finite number");
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? "0" : String(r);
}

function scultaValue(v: number | Points): string {
  if (typeof v === "number") return num(v);
  if (Array.isArray(v))
    return `[${v.map(([x, y, z = 0]) => `(${num(x)}, ${num(y)}, ${num(z)})`).join(", ")}]`;
  throw new Error(`Cannot write ${typeof v} as a Sculta parameter`);
}

/**
 * Write values into a script's `# @params` block. A name the block does not declare is an
 * error, so a typo cannot silently leave a default in place.
 */
export function fillParams(script: string, values: Params, label = "script"): string {
  const lines = script.split("\n");
  const start = lines.findIndex((l) => l.startsWith("# @params"));
  const end = lines.findIndex((l) => l.startsWith("# @end"));
  if (start < 0 || end < start) throw new Error(`${label} has no @params block`);
  const unused = new Set(Object.keys(values));
  for (let i = start + 1; i < end; i++) {
    const m = lines[i].match(/^([a-z_][a-z0-9_]*)(\s*=\s*)(.*?)(\s*#.*)?$/);
    if (!m || !(m[1] in values)) continue;
    unused.delete(m[1]);
    const comment = m[4] ?? "";
    lines[i] = `${m[1]}${m[2]}${scultaValue(values[m[1]])}${comment}`;
  }
  if (unused.size) throw new Error(`${label} has no parameter named ${[...unused].join(", ")}`);
  return lines.join("\n");
}

/** A complete, runnable script: the shared library, then the part with its values. */
export function partScript(partName: string, values: Params): string {
  const script = scultaParts[partName];
  if (script === undefined) throw new Error(`No Sculta script for ${partName}`);
  return `${scultaLibrary}\n\n# ---- parts/${partName}.sculta ----\n${fillParams(script, values, `${partName}.sculta`)}\n`;
}
