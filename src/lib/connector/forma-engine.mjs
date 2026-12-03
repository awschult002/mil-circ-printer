// @ts-nocheck
// Modified version of forma-3d lib/index.mjs (forma-3d 0.4.2).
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

let cachedEngine = null;

class FormaEngine {
  constructor(instance) {
    this.exports = instance.exports;
    this.memory = instance.exports.memory;
  }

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
  constructor(engine, id) {
    this._engine = engine;
    this._id = id;
    this._freed = false;
  }

  _checkOpen() {
    if (this._freed) throw new Error("Forma session has been freed");
  }

  eval(code, { strict = true } = {}) {
    this._checkOpen();
    this._engine._withUtf8(code, (ptr, len) => {
      this._engine.exports.forma_session_eval(this._id, ptr, len, 0, strict ? 1 : 0);
    });
    return JSON.parse(decoder.decode(this._engine._readResultBytes()));
  }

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
  const inPage = typeof window !== "undefined" || typeof WorkerGlobalScope !== "undefined";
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

export async function withSession(fn) {
  const engine = await loadFormaEngine();
  const session = engine.createSession();
  try {
    return await fn(session);
  } finally {
    session.free();
  }
}
