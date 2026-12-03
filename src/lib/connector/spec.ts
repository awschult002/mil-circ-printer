/** Published MIL-DTL-38999 Series III interface data (millimeters unless noted). */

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

/** Class 2A external coupling thread, inches: major max, minor min. Sizes 21–25 follow the Rev L offsets used on 17/19. */
const THREAD_IN: Record<ShellSize, [number, number]> = {
  9: [0.6235, 0.5535],
  11: [0.7485, 0.6785],
  13: [0.8735, 0.8035],
  15: [0.9985, 0.9285],
  17: [1.1855, 1.0955],
  19: [1.248, 1.158],
  21: [1.373, 1.283],
  23: [1.498, 1.408],
  25: [1.623, 1.533],
};

export interface ShellSpec {
  size: ShellSize;
  code: string;
  /** Basic triple-start callout, inches. */
  threadCallout: string;
  /** External (receptacle) crest / root radii, mm, before print clearance. */
  extCrestR: number;
  extRootR: number;
  /** Internal (plug nut) crest / root radii, mm. */
  intCrestR: number;
  intRootR: number;
  lead: number;
  pitch: number;
  accMajor: number;
  accCallout: string;
  jamMajor: number;
  jamCallout: string;
  flange: number;
  holeX: number;
  holeY: number;
  slotL: number;
  slotW: number;
  teeth: number;
  nutOd: number;
  panelBore: number;
  jamFlat: number;
  jamHex: number;
  jamPanel: number;
}

const ACC = [12, 15, 18, 22, 25, 28, 31, 34, 37];
const JAM = [17, 20, 25, 28, 32, 35, 38, 41, 44];
const FLANGE = [23.8, 26.2, 28.6, 31, 33.3, 36.5, 39.7, 42.9, 46];
const HOLEX = [18.26, 20.62, 23.01, 24.61, 26.97, 29.36, 31.75, 34.93, 38.1];
const HOLEY = [15.09, 18.26, 20.62, 23.01, 24.61, 26.97, 29.36, 31.75, 34.93];
const SLOTL = [5.49, 4.93, 4.93, 4.39, 4.93, 4.93, 4.93, 6.15, 6.15];
const SLOTW = [3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.91, 3.91];
const TEETH = [12, 16, 20, 24, 28, 32, 36, 40, 44];
const NUTOD = [21.8, 25, 29.4, 32.5, 35.7, 38.5, 41.7, 44.9, 48];
const PANEL = [16.66, 20.22, 23.42, 26.59, 30.96, 32.94, 36.12, 39.29, 42.47];
const JFLAT = [16.53, 19.07, 23.82, 26.97, 30.15, 33.32, 36.5, 39.67, 42.85];
const JHEX = [22.23, 25.4, 31.75, 34.93, 38.1, 41.28, 44.45, 47.63, 50.8];
const JPAN = [17.78, 20.96, 25.65, 28.83, 32.01, 35.18, 38.35, 41.53, 44.7];
const CALLOUT = [
  '.6250-0.1P-0.3L',
  '.7500-0.1P-0.3L',
  '.8750-0.1P-0.3L',
  '1.0000-0.1P-0.3L',
  '1.1875-0.1P-0.3L',
  '1.2500-0.1P-0.3L',
  '1.3750-0.1P-0.3L',
  '1.5000-0.1P-0.3L',
  '1.6250-0.1P-0.3L',
];

const IN2MM = 25.4;

export function shellSpec(size: ShellSize): ShellSpec {
  const i = SHELL_SIZES.indexOf(size);
  const [maj, min] = THREAD_IN[size];
  const extCrestR = (maj * IN2MM) / 2;
  const extRootR = (min * IN2MM) / 2;
  // Class 2B offsets measured from the size 9–11 tables in MIL-DTL-38999.
  const intCrestR = ((min + 0.0257) * IN2MM) / 2;
  const intRootR = ((maj + 0.0055) * IN2MM) / 2;
  return {
    size,
    code: SIZE_CODE[size],
    threadCallout: CALLOUT[i] + "-TS",
    extCrestR,
    extRootR,
    intCrestR,
    intRootR,
    lead: 0.3 * IN2MM,
    pitch: 0.1 * IN2MM,
    accMajor: ACC[i],
    accCallout: `M${ACC[i]}×1.0-6g`,
    jamMajor: JAM[i],
    jamCallout: `M${JAM[i]}×1-6g`,
    flange: FLANGE[i],
    holeX: HOLEX[i],
    holeY: HOLEY[i],
    slotL: SLOTL[i],
    slotW: SLOTW[i],
    teeth: TEETH[i],
    nutOd: NUTOD[i],
    panelBore: PANEL[i],
    jamFlat: JFLAT[i],
    jamHex: JHEX[i],
    jamPanel: JPAN[i],
  };
}

/** Minor-key angles, degrees clockwise from the master key at 12 o'clock, receptacle mating face. */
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
