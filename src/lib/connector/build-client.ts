export interface BuiltPart {
  id: string;
  label: string;
  filename: string;
  positions: Float32Array;
  indices: Uint32Array;
}

export interface ConnectorJob {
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

export interface DrawingCheck {
  label: string;
  detail: string;
  ok: boolean | null;
}

export interface DrawingSheet {
  id: string;
  label: string;
  filename: string;
  svg: string;
  box: [number, number, number];
  watertight: boolean;
  checks: DrawingCheck[];
}

type Channel = "preview" | "export";
type Kind = "connector" | "coupon" | "draw" | "variant";

/** Facet counts of an insert script the kernel accepts. */
export interface InsertVariant {
  cavity_segs: number;
  pin_segs: number;
}

interface Waiter {
  resolve: (parts: BuiltPart[], variant?: InsertVariant | null) => void;
  reject: (err: Error) => void;
  onSheet?: (sheet: DrawingSheet) => void;
}

let worker: Worker | null = null;
let seq = 0;
let epochSeq = 0;
const waiters = new Map<number, Waiter>();

function failAll(err: Error) {
  for (const waiter of waiters.values()) waiter.reject(err);
  waiters.clear();
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./build-worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (ev: MessageEvent) => {
    const msg = ev.data as {
      type: string;
      job: number;
      parts?: BuiltPart[];
      variant?: InsertVariant | null;
      sheet?: DrawingSheet;
      message?: string;
    };
    const waiter = waiters.get(msg.job);
    if (!waiter) return;
    if (msg.type === "sheet" && msg.sheet) {
      waiter.onSheet?.(msg.sheet);
      return;
    }
    waiters.delete(msg.job);
    if (msg.type === "result" && msg.parts) waiter.resolve(msg.parts, msg.variant);
    else if (msg.type === "cancelled") {
      const err = new Error("cancelled");
      err.name = "AbortError";
      waiter.reject(err);
    } else waiter.reject(new Error(msg.message || "Build failed"));
  };
  worker.onerror = () => {
    failAll(new Error("The modeling worker stopped"));
    worker?.terminate();
    worker = null;
  };
  return worker;
}

function request(kind: Kind, opt: unknown, channel: Channel, epoch = 0) {
  const job = ++seq;
  return new Promise<BuiltPart[]>((resolve, reject) => {
    waiters.set(job, { resolve, reject });
    getWorker().postMessage({ job, kind, channel, epoch, opt });
  });
}

/** Bumps the preview generation so an in-flight model is dropped. */
export function nextPreviewEpoch() {
  return ++epochSeq;
}

export function cancelPreview() {
  const epoch = ++epochSeq;
  if (!worker) return epoch;
  worker.postMessage({ job: 0, kind: "connector", channel: "preview", epoch, opt: null, cancelOnly: true });
  return epoch;
}

export function previewConnector(opt: ConnectorJob, epoch: number) {
  return request("connector", opt, "preview", epoch);
}

export function exportConnector(opt: ConnectorJob) {
  return request("connector", opt, "export");
}

export function exportCoupon(opt: { size: number; clearance: number; pn: string }) {
  return request("coupon", opt, "export");
}

/**
 * The insert facet counts that build for this connector, so a downloaded script runs
 * unchanged. Undefined if none builds. The worker remembers an insert it has already built.
 */
export function insertVariant(opt: ConnectorJob) {
  const job = ++seq;
  return new Promise<InsertVariant | undefined>((resolve, reject) => {
    waiters.set(job, { resolve: (_parts, variant) => resolve(variant ?? undefined), reject });
    getWorker().postMessage({ job, kind: "variant", channel: "export", epoch: 0, opt });
  });
}

/** Drawings from the same compile that builds the solid. Streams one sheet per part. */
export function drawConnector(opt: ConnectorJob, epoch: number, onSheet: (sheet: DrawingSheet) => void) {
  const job = ++seq;
  return new Promise<void>((resolve, reject) => {
    waiters.set(job, {
      resolve: () => resolve(),
      reject,
      onSheet,
    });
    getWorker().postMessage({ job, kind: "draw", channel: "preview", epoch, opt });
  });
}
