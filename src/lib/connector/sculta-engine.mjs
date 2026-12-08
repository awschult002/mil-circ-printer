// Loads the Sculta modeling kernel (sculta-3d, GPL-3.0-or-later) and hands
// out one session at a time. The engine and session classes are the
// package's own, unmodified (sculta-3d/edge). Only the wasm bytes are
// fetched here: in the browser from /vendor/sculta/sculta.wasm, a byte
// copy of node_modules/sculta-3d/wasm/sculta.wasm, and in Node from the
// package itself. See /vendor/sculta/LICENSE and /vendor/sculta/NOTICE.

import { ScultaEngine } from "sculta-3d/edge";

const WASM_PUBLIC = "/vendor/sculta/sculta.wasm";

/** @type {Promise<ScultaEngine> | null} */
let cachedEngine = null;

async function wasmBytes() {
  // `typeof` on an undeclared global is safe at runtime; in a worker there is no `window`.
  const inPage =
    typeof window !== "undefined" ||
    (typeof self !== "undefined" && /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (self)).WorkerGlobalScope !== undefined);
  if (!inPage && typeof process !== "undefined" && typeof process.getBuiltinModule === "function") {
    const fs = process.getBuiltinModule("fs/promises");
    const { createRequire } = process.getBuiltinModule("module");
    // Resolved at run time, so the bundler does not emit a second copy of the wasm.
    const path = createRequire(import.meta.url).resolve("sculta-3d/sculta.wasm");
    return fs.readFile(path);
  }
  const res = await fetch(WASM_PUBLIC);
  if (!res.ok) throw new Error("Could not load the Sculta modeling kernel");
  return res.arrayBuffer();
}

export async function loadScultaEngine() {
  if (!cachedEngine) {
    const loading = (async () => {
      const bytes = await wasmBytes();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      return new ScultaEngine(instance);
    })();
    cachedEngine = loading;
    loading.catch(() => {
      if (cachedEngine === loading) cachedEngine = null;
    });
  }
  return cachedEngine;
}

/**
 * @template T
 * @param {(session: import("sculta-3d").ScultaSession) => T | Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withSession(fn) {
  let engine = await loadScultaEngine();
  // A wasm trap can leave the instance in a bad state; start a fresh one.
  if (/** @type {{ _trapped?: boolean }} */ (/** @type {unknown} */ (engine))._trapped) {
    cachedEngine = null;
    engine = await loadScultaEngine();
  }
  const session = engine.createSession();
  try {
    return await fn(session);
  } finally {
    session.free();
  }
}
