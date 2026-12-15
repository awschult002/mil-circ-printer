export interface MeshPart {
  id: string;
  label: string;
  filename: string;
  positions: Float32Array;
  indices: Uint32Array;
}

export interface ArrangementSummary {
  id: string;
  service: string;
  count: number;
  sizes: string;
}

export interface BuildOptions {
  size: number;
  style: "plug" | "wall" | "jam";
  arrangementId: string;
  gender: "P" | "S";
  keying: "N" | "A" | "B" | "C" | "D" | "E";
  clearance: number;
  backshell: "none" | "straight" | "elbow45" | "elbow90" | "boot";
  cableDiameter: number;
  printedPins: boolean;
  slotted: boolean;
  panel: boolean;
  pn: string;
}

export function listArrangements(size: number): ArrangementSummary[];
export function arrangement(
  id: string,
): {
  shell: number;
  service: string;
  contacts: { id: string; x: number; y: number; size: string }[];
} | null;
export function buildConnector(opt: BuildOptions, signal?: AbortSignal): Promise<{
  spec: import("./spec").ShellSpec;
  parts: MeshPart[];
}>;
export interface ScultaSource {
  id: string;
  label: string;
  filename: string;
  code: string;
}

export interface InsertVariant {
  cavity_segs: number;
  pin_segs: number;
}
/** Facet counts the build tries for the insert cavities and pins, in order. */
export const INSERT_VARIANTS: InsertVariant[];
export function scultaSources(opt: BuildOptions, variant?: InsertVariant): ScultaSource[];
/** The first insert variant the kernel accepts for this build, or undefined if none is. */
export function insertVariantFor(opt: BuildOptions, signal?: AbortSignal): Promise<InsertVariant | undefined>;
/** scultaSources with the insert written in the variant that builds, so it runs unchanged. */
export function resolveSources(opt: BuildOptions, signal?: AbortSignal): Promise<ScultaSource[]>;
export function couponSources(opt: {
  size: number;
  clearance: number;
  pn: string;
}): ScultaSource[];
export function buildCoupon(opt: {
  size: number;
  clearance: number;
  pn: string;
}, signal?: AbortSignal): Promise<MeshPart[]>;
