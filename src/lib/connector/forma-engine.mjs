// Modified version of forma-3d lib/index.mjs (forma-3d 0.4.5).
// Copyright (C) wrong-nebula. Modified 2026-12-02: load the unmodified
// wasm in the browser without node:fs. Changes are this loader only.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed WITHOUT ANY WARRANTY; without even the
// implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR
// PURPOSE. See /vendor/forma/LICENSE and /vendor/forma/NOTICE.

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

const WASM_PUBLIC = "/vendor/forma/forma.wasm";

/** @type {Promise<FormaEngine> | null} */
let cachedEngine = null;

/**
 * @typedef {Object} FormaWasmExports
 * @property {WebAssembly.Memory} memory
 * @property {(len: number) => number} forma_alloc
 * @property {(ptr: number, len: number) => void} forma_dealloc
 * @property {() => number} forma_result_ptr
 * @property {() => number} forma_result_len
 * @property {() => number} forma_result_is_err
 * @property {() => number} forma_session_new
 * @property {(id: number, ptr: number, len: number, mode: number, strict: number) => void} forma_session_eval
 * @property {(id: number, fptr: number, flen: number, pptr: number, plen: number, size: number) => void} forma_session_export
 * @property {(id: number) => void} forma_session_free
 */

class FormaEngine {
  /** @param {WebAssembly.Instance} instance */
  constructor(instance) {
    this.exports = /** @type {FormaWasmExports} */ (/** @type {unknown} */ (instance.exports));
    this.memory = this.exports.memory;
  }

  /**
   * @template T
   * @param {string} str
   * @param {(ptr: number, len: number) => T} fn
   * @returns {T}
   */
  _withUtf8(str, fn) {
    const bytes = encoder.encode(str ?? "");
    const ptr = this.exports.forma_alloc(bytes.length);
    try {
      if (bytes.length > 0) {
        new Uint8Array(this.memory.buffer, ptr, bytes.length).set(bytes);
      }
      return fn(ptr, bytes.length);
    } finally {
      this.exports.forma_dealloc(ptr, bytes.length);
    }
  }

  _readResultBytes() {
    const ptr = this.exports.forma_result_ptr();
    const len = this.exports.forma_result_len();
    const isErr = this.exports.forma_result_is_err() !== 0;
    const copy = new Uint8Array(this.memory.buffer, ptr, len).slice();
    if (isErr) throw new Error(decoder.decode(copy));
    return copy;
  }

  createSession() {
    const id = this.exports.forma_session_new();
    return new FormaSession(this, id);
  }
}

class FormaSession {
  /**
   * @param {FormaEngine} engine
   * @param {number} id
   */
  constructor(engine, id) {
    this._engine = engine;
    this._id = id;
    this._freed = false;
  }

  _checkOpen() {
    if (this._freed) throw new Error("Forma session has been freed");
  }

  /**
   * @param {string} code
   * @param {{ strict?: boolean }} [options]
   */
  eval(code, { strict = true } = {}) {
    this._checkOpen();
    this._engine._withUtf8(code, (ptr, len) => {
      this._engine.exports.forma_session_eval(this._id, ptr, len, 0, strict ? 1 : 0);
    });
    return JSON.parse(decoder.decode(this._engine._readResultBytes()));
  }

  /**
   * @param {string} format
   * @param {{ part?: string }} [options]
   * @returns {Uint8Array}
   */
  exportBytes(format, { part = "" } = {}) {
    this._checkOpen();
    return this._engine._withUtf8(format, (ep, el) =>
      this._engine._withUtf8(part || "", (pp, pl) => {
        this._engine.exports.forma_session_export(this._id, ep, el, pp, pl, 512);
        return this._engine._readResultBytes();
      }),
    );
  }

  free() {
    if (!this._freed) {
      this._freed = true;
      this._engine.exports.forma_session_free(this._id);
    }
  }
}

async function wasmBytes() {
  // `typeof` on an undeclared global is safe at runtime; in a worker there is no `window`.
  const inPage =
    typeof window !== "undefined" ||
    (typeof self !== "undefined" && /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (self)).WorkerGlobalScope !== undefined);
  if (!inPage && typeof process !== "undefined" && typeof process.getBuiltinModule === "function") {
    const fs = process.getBuiltinModule("fs/promises");
    const url = new URL("../../../node_modules/forma-3d/wasm/forma.wasm", import.meta.url);
    return fs.readFile(url);
  }
  const res = await fetch(WASM_PUBLIC);
  if (!res.ok) throw new Error("Could not load the Forma modeling kernel");
  return res.arrayBuffer();
}

export async function loadFormaEngine() {
  if (!cachedEngine) {
    cachedEngine = (async () => {
      const bytes = await wasmBytes();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      return new FormaEngine(instance);
    })();
  }
  return cachedEngine;
}

/**
 * @template T
 * @param {(session: FormaSession) => T | Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withSession(fn) {
  const engine = await loadFormaEngine();
  const session = engine.createSession();
  try {
    return await fn(session);
  } finally {
    session.free();
  }
}
