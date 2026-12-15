import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const pkgDir = dirname(dirname(require.resolve("sculta-3d/sculta.wasm")));
const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
const vendor = join(root, "public", "vendor", "sculta");
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

test("the served wasm is the installed sculta-3d wasm, byte for byte", () => {
  assert.equal(sha(join(vendor, "sculta.wasm")), sha(join(pkgDir, "wasm", "sculta.wasm")));
});

test("the served license is the package license", () => {
  assert.equal(readFileSync(join(vendor, "LICENSE"), "utf8"), readFileSync(join(pkgDir, "LICENSE"), "utf8"));
});

test("the notice names the installed version", () => {
  const notice = readFileSync(join(vendor, "NOTICE"), "utf8");
  assert.match(notice, new RegExp(`sculta-3d@${pkg.version.replaceAll(".", "\\.")}\\b`));
  assert.match(notice, new RegExp(`sculta-3d version ${pkg.version.replaceAll(".", "\\.")}\\b`));
});
