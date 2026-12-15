import assert from "node:assert/strict";
import test from "node:test";
import { INSERT_VARIANTS, listArrangements, scultaSources } from "../src/lib/connector/geometry.mjs";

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
