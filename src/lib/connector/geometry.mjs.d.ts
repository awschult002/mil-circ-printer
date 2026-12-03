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
  boreR: number;
  insertR: number;
  noseLen: number;
  parts: MeshPart[];
}>;
export interface FormaSource {
  id: string;
  label: string;
  filename: string;
  code: string;
}

export function formaSources(opt: BuildOptions): FormaSource[];
export function couponSources(opt: {
  size: number;
  clearance: number;
  pn: string;
}): FormaSource[];
export function buildCoupon(opt: {
  size: number;
  clearance: number;
  pn: string;
}, signal?: AbortSignal): Promise<MeshPart[]>;
