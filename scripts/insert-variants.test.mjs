import assert from "node:assert/strict";
import test from "node:test";
import { INSERT_VARIANTS, insertVariantFor, listArrangements, resolveSources, scultaSources } from "../src/lib/connector/geometry.mjs";

const opt = (size) => ({
  size,
  style: "plug",
  gender: "S",
  arrangementId: listArrangements(size)[0].id,
  keying: "N",
  clearance: 0.18,
  backshell: "none",
  cableDiameter: 8,
  printedPins: true,
  slotted: false,
  panel: false,
  pn: "t",
});
const insertOf = (o, v) => scultaSources(o, v).find((s) => s.id === "insert").code;

test("the first insert variant is the script's own default", () => {
  const o = opt(17);
  assert.equal(insertOf(o, INSERT_VARIANTS[0]), insertOf(o));
  assert.match(insertOf(o), /^cavity_segs = 20 /m);
  assert.match(insertOf(o), /^pin_segs = 12 /m);
});

test("each later variant writes its facet counts into the script and nothing else", () => {
  const o = opt(17);
  const base = insertOf(o).split("\n");
  for (const v of INSERT_VARIANTS.slice(1)) {
    const code = insertOf(o, v).split("\n");
    assert.equal(code.length, base.length);
    const changed = code.filter((l, i) => l !== base[i]);
    assert.ok(changed.every((l) => /^(cavity_segs|pin_segs) = /.test(l)), JSON.stringify(changed));
    assert.ok(code.includes(`cavity_segs = ${v.cavity_segs}     # facets per cavity; the app tries other counts if the kernel rejects a cut`));
  }
});

test("the variants are distinct", () => {
  assert.equal(new Set(INSERT_VARIANTS.map((v) => `${v.cavity_segs}/${v.pin_segs}`)).size, INSERT_VARIANTS.length);
});

// Inserts that Sculta 0.4.6 rejects with the default facet counts and builds with a later variant.
const RETRY_CASES = [
  { size: 15, style: "jam", gender: "S", arrangementId: "15-15", clearance: 0.06, variant: 1 },
  { size: 21, style: "plug", gender: "P", arrangementId: "21-1", clearance: 0.14, variant: 5 },
];

async function builds(code) {
  const { withSession } = await import("../src/lib/connector/sculta-engine.mjs");
  try {
    await withSession((session) => {
      session.eval(code, { strict: true });
    });
    return true;
  } catch {
    return false;
  }
}

for (const c of RETRY_CASES) {
  test(`the downloaded insert for ${c.arrangementId} ${c.style}/${c.gender} at ${c.clearance} builds unchanged`, async () => {
    const o = { ...opt(c.size), ...c };
    const plain = insertOf(o);
    assert.equal(await builds(plain), false, "the default variant should be rejected; if the kernel now accepts it, pick another case");
    const resolved = (await resolveSources(o)).find((s) => s.id === "insert").code;
    assert.equal(resolved, insertOf(o, INSERT_VARIANTS[c.variant]));
    assert.notEqual(resolved, plain);
    assert.equal(await builds(resolved), true);
    // Every other part is the same script as scultaSources writes.
    const others = (await resolveSources(o)).filter((s) => s.id !== "insert");
    assert.deepEqual(others, scultaSources(o).filter((s) => s.id !== "insert"));
  });
}

test("an insert that builds first time is downloaded with the default variant", async () => {
  const o = opt(17);
  assert.equal(await insertVariantFor(o), INSERT_VARIANTS[0]);
  assert.deepEqual(await resolveSources(o), scultaSources(o));
});
