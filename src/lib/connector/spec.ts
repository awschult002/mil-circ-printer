/**
 * Published MIL-DTL-38999 Series III interface data, millimeters unless noted.
 *
 * Sources (cited per table below):
 * - [38999K] MIL-DTL-38999K, Figure 3 (series III intermateability) and Figure 6
 *   (key/keyway polarization). everyspec.com, MIL-DTL-38999K.
 * - [G20] Glenair D38999/20 wall mount receptacle data sheet (dimension table B..H).
 * - [G24] Glenair D38999/24 jam nut receptacle data sheet (U, V, W, Z, AA, BB).
 * - [G26] Glenair D38999/26 plug data sheet (CC, DD).
 * - [G233] Glenair 233-105 data sheet, recommended panel holes (M, P, R).
 *
 * Tables hold [max, min] where the source gives limits. `mid()` takes the middle.
 */

export const SHELL_SIZES = [9, 11, 13, 15, 17, 19, 21, 23, 25] as const;
export type ShellSize = (typeof SHELL_SIZES)[number];

export const SIZE_CODE: Record<ShellSize, string> = {
  9: "A",
  11: "B",
  13: "C",
  15: "D",
  17: "E",
  19: "F",
  21: "G",
  23: "H",
  25: "J",
};

type Limits = readonly [max: number, min: number];

export function mid([max, min]: Limits): number {
  return (max + min) / 2;
}

const IN2MM = 25.4;

/** [38999K] Fig. 3, BB thread, external class 2A, inches: major max, pitch max, minor min. */
const EXT_THREAD_IN: readonly [number, number, number][] = [
  [0.6235, 0.5975, 0.5535],
  [0.7485, 0.7225, 0.6785],
  [0.8735, 0.8475, 0.8035],
  [0.9985, 0.9725, 0.9285],
  [1.1855, 1.1515, 1.0955],
  [1.248, 1.214, 1.158],
  [1.373, 1.339, 1.283],
  [1.498, 1.464, 1.408],
  [1.623, 1.589, 1.533],
];

/** [38999K] Fig. 3, DD thread, internal class 2B, inches: minor min, pitch min, major min. */
const INT_THREAD_IN: readonly [number, number, number][] = [
  [0.5792, 0.599, 0.629],
  [0.7042, 0.724, 0.754],
  [0.8292, 0.849, 0.879],
  [0.9542, 0.974, 1.004],
  [1.1274, 1.1535, 1.1915],
  [1.19, 1.216, 1.254],
  [1.315, 1.341, 1.379],
  [1.44, 1.466, 1.504],
  [1.565, 1.591, 1.629],
];

/** [38999K] Fig. 3: receptacle bore H, receptacle keyway diameter J. */
const REC_BORE_H: readonly Limits[] = [
  [11.36, 11.2], [14.61, 14.45], [17.45, 17.3], [20.63, 20.44], [23.8, 23.64],
  [26.47, 26.31], [29.64, 29.49], [32.82, 32.66], [35.99, 35.84],
];
const REC_KEYWAY_J: readonly Limits[] = [
  [12.63, 12.34], [15.88, 15.6], [19.66, 19.38], [22.84, 22.56], [26.01, 25.73],
  [28.63, 28.4], [31.85, 31.57], [35.03, 34.75], [38.2, 37.92],
];
/** [38999K] Fig. 3: plug nose W, plug key tips V, plug nose bore U (nominal, +.13/-.03). */
const PLUG_NOSE_W: readonly Limits[] = [
  [11.13, 10.97], [14.38, 14.22], [17.22, 17.07], [20.4, 20.24], [23.57, 23.42],
  [26.24, 26.09], [29.42, 29.26], [32.59, 32.44], [35.77, 35.61],
];
const PLUG_KEY_V: readonly Limits[] = [
  [12.27, 11.99], [15.52, 15.24], [19.31, 19.02], [22.48, 22.2], [25.66, 25.37],
  [28.32, 28.04], [31.5, 31.22], [34.67, 34.39], [37.85, 37.57],
];
const PLUG_BORE_U = [9.83, 13.06, 15.95, 19.13, 22.3, 24.69, 27.86, 31.04, 34.21];

/** [38999K] Fig. 6: key and keyway widths (same for every size), plug key length. */
export const KEY_WIDTHS = {
  mainKeyway: [3.33, 3.17] as Limits,
  minorKeyway: [1.73, 1.57] as Limits,
  mainKey: [2.57, 2.41] as Limits,
  minorKey: [1.35, 1.19] as Limits,
  /** [38999K] Fig. 3: plug key length, minimum. */
  keyLengthMin: 7.24,
};

/** [38999K] Fig. 3 alternate view: full coupling thread on the receptacle, minimum. */
export const FULL_THREAD_MIN = 10.87;

/** [G26] DD max: coupling nut OD. */
const NUTOD = [21.79, 24.99, 29.39, 32.51, 35.71, 38.51, 41.71, 44.91, 48.01];
/** [G26] overall plug length, max. */
export const PLUG_LENGTH_MAX = 30.99;

/** Accessory thread, M x 1.0-6g 0.100R ([G20] J thread). */
const ACC = [12, 15, 18, 22, 25, 28, 31, 34, 37];

/** [G20] B square flange (nominal), C BSC and D BSC hole spacing, E hole width, F slot length. */
const FLANGE = [23.8, 26.2, 28.6, 31, 33.3, 36.5, 39.7, 42.9, 46];
const HOLE_C = [18.26, 20.62, 23.01, 24.61, 26.97, 29.36, 31.75, 34.92, 38.1];
const HOLE_D = [15.09, 18.26, 20.62, 23.01, 24.61, 26.97, 29.36, 31.75, 34.92];
const SLOTW = [3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.91, 3.91];
const SLOTL = [5.49, 4.93, 4.93, 4.39, 4.93, 4.93, 4.93, 6.15, 6.15];
/** [G20] G: flange thickness. H: mating face to flange front face. */
const FLANGE_G: readonly Limits[] = [
  [2.49, 2.11], [2.49, 2.11], [2.49, 2.11], [2.49, 2.11], [2.49, 2.11], [2.49, 2.11],
  [3.2, 2.11], [3.2, 2.11], [3.2, 2.11],
];
const FACE_TO_FLANGE_H: readonly Limits[] = [
  [20.83, 19.58], [20.83, 19.58], [20.83, 19.58], [20.83, 19.58], [20.83, 19.58], [20.83, 19.58],
  [20.07, 18.82], [20.07, 18.82], [20.07, 18.82],
];
/** [G20] overall wall receptacle length, max. */
export const WALL_LENGTH_MAX = 31.5;
/** [G233] M: back panel mounting hole, minimum diameter. */
const PANEL = [16.66, 20.22, 23.42, 26.59, 30.96, 32.94, 36.12, 39.29, 42.47];

/** [G24] X thread M x 1.0 (jam thread), W flats on the shell, AA/BB panel cut-out. */
const JAM = [17, 20, 25, 28, 32, 35, 38, 41, 44];
const JFLAT = [16.53, 19.07, 23.82, 26.97, 30.15, 33.32, 36.5, 39.67, 42.85];
const JPAN = [17.78, 20.96, 25.65, 28.83, 32.01, 35.18, 38.35, 41.53, 44.7];
const JPAN_FLAT: readonly Limits[] = [
  [16.79, 16.64], [19.58, 19.33], [24.26, 24.0], [27.56, 27.3], [30.73, 30.48],
  [33.91, 33.65], [37.08, 36.83], [40.26, 40.0], [43.43, 43.18],
];
/** [G24] V: jam nut hex across flats. U: round flange diameter. */
const JAM_HEX_V: readonly Limits[] = [
  [27.41, 26.59], [32.21, 31.39], [35.31, 34.49], [38.51, 37.69], [41.71, 40.89],
  [46.41, 45.59], [49.61, 48.79], [52.81, 51.99], [56.01, 55.19],
];
const JAM_FLANGE_U: readonly Limits[] = [
  [30.51, 29.9], [35.2, 34.59], [38.4, 37.8], [41.61, 41.0], [44.81, 44.2],
  [49.5, 48.9], [52.71, 52.1], [55.91, 55.3], [59.0, 58.39],
];
/** [G24] Z: panel thickness range. */
const JAM_PANEL_Z: readonly Limits[] = [
  [3.1, 2.11], [3.1, 2.11], [3.1, 2.11], [3.1, 2.11], [3.1, 2.11], [3.1, 2.11],
  [3.89, 2.9], [3.89, 2.9], [3.89, 2.9],
];
/** [G24] mating face to jam nut front (.555-.579 in) and to flange front (.890 in max). */
export const JAM_FACE_TO_NUT: Limits = [14.71, 14.1];
export const JAM_FACE_TO_FLANGE_MAX = 22.61;
/** [G24] overall jam nut receptacle length, max. */
export const JAM_LENGTH_MAX = 32.51;

const CALLOUT = [
  ".6250-0.1P-0.3L",
  ".7500-0.1P-0.3L",
  ".8750-0.1P-0.3L",
  "1.0000-0.1P-0.3L",
  "1.1875-0.1P-0.3L",
  "1.2500-0.1P-0.3L",
  "1.3750-0.1P-0.3L",
  "1.5000-0.1P-0.3L",
  "1.6250-0.1P-0.3L",
];

/** Diameters, mm, for one helical thread: crest, pitch line and root. */
export interface ThreadDia {
  major: number;
  pitch: number;
  minor: number;
}

export interface ShellSpec {
  size: ShellSize;
  code: string;
  /** Basic triple-start callout, inches. */
  threadCallout: string;
  /** Receptacle coupling thread, class 2A limits that give the most clearance. */
  extThread: ThreadDia;
  /** Coupling nut thread, class 2B limits that give the least clearance. */
  intThread: ThreadDia;
  lead: number;
  pitch: number;
  recBore: number;
  recKeywayDia: number;
  plugNose: number;
  plugKeyDia: number;
  plugBore: number;
  accMajor: number;
  accCallout: string;
  nutOd: number;
  flange: number;
  flangeThickness: number;
  faceToFlange: number;
  holeSpacingFront: number;
  holeSpacingRear: number;
  slotL: number;
  slotW: number;
  panelBore: number;
  jamMajor: number;
  jamCallout: string;
  jamFlat: number;
  jamHex: number;
  jamFlange: number;
  jamPanel: number;
  jamPanelFlat: number;
  jamPanelThickness: number;
}

function inchDia([a, b, c]: readonly [number, number, number]): [number, number, number] {
  return [a * IN2MM, b * IN2MM, c * IN2MM];
}

export function shellSpec(size: ShellSize): ShellSpec {
  const i = SHELL_SIZES.indexOf(size);
  const [extMajor, extPitch, extMinor] = inchDia(EXT_THREAD_IN[i]);
  const [intMinor, intPitch, intMajor] = inchDia(INT_THREAD_IN[i]);
  return {
    size,
    code: SIZE_CODE[size],
    threadCallout: CALLOUT[i] + "-TS",
    extThread: { major: extMajor, pitch: extPitch, minor: extMinor },
    intThread: { major: intMajor, pitch: intPitch, minor: intMinor },
    lead: 0.3 * IN2MM,
    pitch: 0.1 * IN2MM,
    recBore: mid(REC_BORE_H[i]),
    recKeywayDia: mid(REC_KEYWAY_J[i]),
    plugNose: mid(PLUG_NOSE_W[i]),
    plugKeyDia: mid(PLUG_KEY_V[i]),
    plugBore: PLUG_BORE_U[i],
    accMajor: ACC[i],
    accCallout: `M${ACC[i]}×1.0-6g`,
    nutOd: NUTOD[i],
    flange: FLANGE[i],
    flangeThickness: mid(FLANGE_G[i]),
    faceToFlange: mid(FACE_TO_FLANGE_H[i]),
    holeSpacingFront: HOLE_C[i],
    holeSpacingRear: HOLE_D[i],
    slotL: SLOTL[i],
    slotW: SLOTW[i],
    panelBore: PANEL[i],
    jamMajor: JAM[i],
    jamCallout: `M${JAM[i]}×1-6g`,
    jamFlat: JFLAT[i],
    jamHex: mid(JAM_HEX_V[i]),
    jamFlange: mid(JAM_FLANGE_U[i]),
    jamPanel: JPAN[i],
    jamPanelFlat: mid(JPAN_FLAT[i]),
    jamPanelThickness: mid(JAM_PANEL_Z[i]),
  };
}

/**
 * Minor key and keyway angles, degrees from the master key at 12 o'clock ([38999K] Fig. 6).
 * Plug: clockwise looking at the plug's mating face. Receptacle: counter-clockwise looking
 * at the receptacle's mating face. Size groups are 9, 11-15 and 17-25.
 */
export const KEY_ANGLES: Record<"S9" | "S11" | "S17", Record<string, number[]>> = {
  S9: {
    N: [105, 140, 215, 265],
    A: [102, 132, 248, 320],
    B: [80, 118, 230, 312],
    C: [35, 140, 205, 275],
    D: [64, 155, 234, 304],
    E: [91, 131, 197, 240],
  },
  S11: {
    N: [95, 141, 208, 236],
    A: [113, 156, 182, 292],
    B: [90, 145, 195, 252],
    C: [53, 156, 220, 255],
    D: [119, 146, 176, 298],
    E: [51, 141, 184, 242],
  },
  S17: {
    N: [80, 142, 196, 293],
    A: [135, 170, 200, 310],
    B: [49, 169, 200, 244],
    C: [66, 140, 200, 257],
    D: [62, 145, 180, 280],
    E: [79, 153, 197, 272],
  },
};

export type KeyLetter = "N" | "A" | "B" | "C" | "D" | "E";

export function keyAngles(size: ShellSize, letter: KeyLetter): number[] {
  const group = size === 9 ? "S9" : size <= 15 ? "S11" : "S17";
  return KEY_ANGLES[group][letter];
}

export const PIN_DIA: Record<string, number> = {
  "22D": 0.76,
  "23": 0.58,
  "20": 1.02,
  "16": 1.63,
  "12": 2.39,
  "10": 3.25,
  "8": 4.5,
};

export const FINISHES = [
  { id: "W", label: "W · olive drab cadmium", color: "#6d7048" },
  { id: "F", label: "F · electroless nickel", color: "#c5c8cc" },
  { id: "Z", label: "Z · zinc nickel", color: "#b7b3a4" },
  { id: "K", label: "K · passivated stainless", color: "#d9dbdf" },
  { id: "S", label: "S · nickel stainless", color: "#e4e6ea" },
] as const;

export type FinishId = (typeof FINISHES)[number]["id"];

export function partNumber(opts: {
  style: "plug" | "wall" | "jam";
  finish: string;
  size: ShellSize;
  arrangement: string;
  gender: "P" | "S";
  keying: string;
}): string {
  const sheet = opts.style === "plug" ? "26" : opts.style === "jam" ? "24" : "20";
  const arr = opts.arrangement.split("-")[1] ?? opts.arrangement;
  return `D38999/${sheet}${opts.finish}${SIZE_CODE[opts.size]}${arr}${opts.gender}${opts.keying}`;
}
