import { buildConnector, buildCoupon, drawConnector, insertVariantFor } from "./geometry.mjs";

interface Job {
  job: number;
  kind: "connector" | "coupon" | "draw" | "variant";
  channel: "preview" | "export";
  epoch: number;
  cancelOnly?: boolean;
  opt: Record<string, unknown> | null;
}

const previewQ: Job[] = [];
const exportQ: Job[] = [];
let busy = false;
let seenEpoch = 0;
let active: AbortController | null = null;

const scope = self as unknown as {
  onmessage: ((ev: MessageEvent<Job>) => void) | null;
  postMessage: (data: unknown, transfer?: Transferable[]) => void;
};

function postCancelled(job: number) {
  scope.postMessage({ type: "cancelled", job });
}

function dropOlderPreviews(epoch: number) {
  if (epoch < seenEpoch) return false;
  if (epoch > seenEpoch) {
    seenEpoch = epoch;
    active?.abort();
    while (previewQ.length) postCancelled(previewQ.shift()!.job);
  }
  return true;
}

scope.onmessage = (ev) => {
  const msg = ev.data;
  if (msg.cancelOnly) {
    dropOlderPreviews(msg.epoch);
    return;
  }
  if (msg.channel === "export") {
    exportQ.push(msg);
  } else if (dropOlderPreviews(msg.epoch)) {
    previewQ.push(msg);
  } else {
    postCancelled(msg.job);
  }
  void pump();
};

async function run(msg: Job, signal: AbortSignal) {
  if (msg.kind === "coupon") {
    return buildCoupon(msg.opt as { size: number; clearance: number; pn: string }, signal);
  }
  const built = await buildConnector(msg.opt as never, signal);
  return built.parts;
}

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (exportQ.length || previewQ.length) {
      const fromExport = exportQ.length > 0;
      const msg = (fromExport ? exportQ.shift() : previewQ.shift()) as Job;
      const ac = new AbortController();
      if (!fromExport) active = ac;
      try {
        if (msg.kind === "variant") {
          const variant = await insertVariantFor(msg.opt as unknown as import("./geometry.mjs").BuildOptions, ac.signal);
          scope.postMessage({ type: "result", job: msg.job, parts: [], variant: variant ?? null });
          continue;
        }
        if (msg.kind === "draw") {
          await drawConnector(msg.opt as unknown as import("./geometry.mjs").BuildOptions, ac.signal, (sheet: object) => {
            if (ac.signal.aborted) return;
            scope.postMessage({ type: "sheet", job: msg.job, sheet });
          });
          if (ac.signal.aborted) postCancelled(msg.job);
          else scope.postMessage({ type: "result", job: msg.job, parts: [] });
          continue;
        }
        const parts = await run(msg, ac.signal);
        if (ac.signal.aborted) {
          postCancelled(msg.job);
          continue;
        }
        const transfers: Transferable[] = [];
        for (const part of parts) transfers.push(part.positions.buffer, part.indices.buffer);
        scope.postMessage({ type: "result", job: msg.job, parts }, transfers);
      } catch (err) {
        if (ac.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
          postCancelled(msg.job);
        } else {
          scope.postMessage({
            type: "error",
            job: msg.job,
            message: err instanceof Error ? err.message : "Build failed",
          });
        }
      } finally {
        if (active === ac) active = null;
      }
    }
  } finally {
    busy = false;
    if (exportQ.length || previewQ.length) void pump();
  }
}
