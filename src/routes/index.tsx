import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import JSZip from "jszip";
import { FaceDiagram } from "@/components/face-diagram";
import { SourcePanel } from "@/components/source-panel";
import { Viewport } from "@/components/viewport";
import { exportConnector, exportCoupon, insertVariant, type ConnectorJob } from "@/lib/connector/build-client";
import { couponSources, scultaSources, listArrangements, arrangement } from "@/lib/connector/geometry.mjs";
import { downloadBlob, meshToStl } from "@/lib/connector/stl";
import { useBench, type BackshellKind, type ShellStyle } from "@/lib/connector/store";
import {
  FINISHES,
  SHELL_SIZES,
  partNumber,
  shellSpec,
  type KeyLetter,
  type ShellSize,
} from "@/lib/connector/spec";

export const Route = createFileRoute("/")({ component: Home });

const KEYS: KeyLetter[] = ["N", "A", "B", "C", "D", "E"];

function Home() {
  const bench = useBench();
  const spec = shellSpec(bench.size);
  const arrangements = listArrangements(bench.size);
  const arr = arrangement(bench.arrangementId);
  const mateStyle: ShellStyle = bench.style === "plug" ? bench.mateStyle : "plug";
  const mateGender = bench.gender === "P" ? "S" : "P";
  const pn = partNumber({
    style: bench.style,
    finish: bench.finish,
    size: bench.size,
    arrangement: bench.arrangementId,
    gender: bench.gender,
    keying: bench.keying,
  });
  const matePn = partNumber({
    style: mateStyle,
    finish: bench.finish,
    size: bench.size,
    arrangement: bench.arrangementId,
    gender: mateGender,
    keying: bench.keying,
  });
  const [packing, setPacking] = useState(false);
  const [packNote, setPackNote] = useState<string | null>(null);

  const primaryOpt = useMemo<ConnectorJob>(
    () => ({
      size: bench.size,
      arrangementId: bench.arrangementId,
      keying: bench.keying,
      clearance: bench.clearance,
      printedPins: bench.printedPins,
      slotted: bench.slotted,
      style: bench.style,
      gender: bench.gender,
      backshell: bench.backshell,
      cableDiameter: bench.cableDiameter,
      panel: bench.showPanel && bench.style !== "plug",
      pn,
    }),
    [bench, pn],
  );
  const mateOpt = useMemo<ConnectorJob>(
    () => ({
      size: bench.size,
      arrangementId: bench.arrangementId,
      keying: bench.keying,
      clearance: bench.clearance,
      printedPins: bench.printedPins,
      slotted: bench.slotted,
      style: mateStyle,
      gender: mateGender,
      backshell: bench.mateBackshell,
      cableDiameter: bench.mateCableDiameter,
      panel: false,
      pn: matePn,
    }),
    [bench, mateGender, matePn, mateStyle],
  );

  const sizeSummary = useMemo(() => {
    if (!arr) return "";
    const counts = new Map<string, number>();
    for (const c of arr.contacts) counts.set(c.size, (counts.get(c.size) ?? 0) + 1);
    return [...counts.entries()].map(([s, n]) => `${n}× #${s}`).join(" · ");
  }, [arr]);

  async function pack(which: "all" | "primary" | "mate" | "coupon") {
    setPacking(true);
    setPackNote(null);
    try {
      const common = {
        size: bench.size,
        arrangementId: bench.arrangementId,
        keying: bench.keying,
        clearance: bench.clearance,
        printedPins: bench.printedPins,
        slotted: bench.slotted,
      };
      const files: { filename: string; data: ArrayBuffer | string }[] = [];
      const pushBuild = async (
        style: ShellStyle,
        gender: "P" | "S",
        backshell: BackshellKind,
        cable: number,
        number: string,
        panel: boolean,
      ) => {
        const opt: ConnectorJob = {
          ...common,
          style,
          gender,
          backshell,
          cableDiameter: cable,
          panel,
          pn: number,
        };
        const built = await exportConnector(opt);
        for (const part of built) files.push({ filename: part.filename, data: meshToStl(part) });
        // The insert script carries the facet counts that built, so it runs unchanged in Sculta.
        for (const src of scultaSources(opt, await insertVariant(opt))) files.push({ filename: src.filename, data: src.code });
      };
      if (which === "primary" || which === "all") {
        await pushBuild(bench.style, bench.gender, bench.backshell, bench.cableDiameter, pn, bench.showPanel && bench.style !== "plug");
      }
      if ((which === "mate" || which === "all") && bench.showMate) {
        await pushBuild(mateStyle, mateGender, bench.mateBackshell, bench.mateCableDiameter, matePn, false);
      }
      if (which === "coupon" || which === "all") {
        const coupons = await exportCoupon({ size: bench.size, clearance: bench.clearance, pn });
        for (const part of coupons) files.push({ filename: part.filename, data: meshToStl(part) });
        for (const src of couponSources({ size: bench.size, clearance: bench.clearance, pn })) {
          files.push({ filename: src.filename, data: src.code });
        }
      }
      if (files.length === 1) {
        const only = files[0];
        const type = typeof only.data === "string" ? "text/plain" : "model/stl";
        downloadBlob(only.filename, new Blob([only.data], { type }));
      } else {
        const zip = new JSZip();
        for (const f of files) zip.file(f.filename, f.data);
        const blob = await zip.generateAsync({ type: "blob" });
        downloadBlob(`${pn}.zip`, blob);
      }
      setPackNote(`${files.length} file${files.length === 1 ? "" : "s"} ready`);
    } catch (err) {
      setPackNote(err instanceof Error ? err.message : "Export failed");
    } finally {
      setPacking(false);
    }
  }

  return (
    <main className="bench">
      <header className="bench-head">
        <div className="brand">
          <img className="brand-mark" src="/icon-192.png" alt="" width={48} height={48} />
          <div>
            <p className="eyebrow">MIL-DTL-38999 · Series III</p>
            <h1>Mil Circ Printer</h1>
            <p className="bench-links">
              <Link to="/guide">How the parts fit</Link>
              <Link to="/drawings">Drawings</Link>
            </p>
          </div>
        </div>
        <div className="pn-block">
          <span className="pn-label">Your half</span>
          <strong className="pn">{pn}</strong>
          <span className="pn-label">Mating half</span>
          <strong className="pn pn-mate">{matePn}</strong>
        </div>
      </header>

      <div className="bench-grid">
        <section className="stage">
          <Viewport />
          <div className="stage-bar">
            <label className="range">
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={bench.explode}
                onChange={(e) => bench.set({ explode: Number(e.target.value) })}
              />
            </label>
            <p className="stage-note">
              Drag to orbit. The plug coupling nut is a separate solid so it can spin onto the receptacle thread.
            </p>
          </div>
        </section>

        <section className="controls">
          <div className="face-card">
            <FaceDiagram
              arrangementId={bench.arrangementId}
              size={bench.size}
              gender={bench.gender}
              keying={bench.keying}
              style={bench.style}
            />
            <div className="face-meta">
              <span>
                {arr ? `${arr.contacts.length} contacts` : "—"} · service {arr?.service ?? "—"}
              </span>
              <span>{sizeSummary}</span>
              <span>
                {bench.gender === "S" ? "Socket face is the mirror of the pin drawing." : "Pin face matches MIL-STD-1560."}
              </span>
            </div>
          </div>

          <fieldset>
            <legend>Shell</legend>
            <div className="seg">
              {(
                [
                  ["plug", "Plug /26"],
                  ["wall", "Wall /20"],
                  ["jam", "Jam nut /24"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={bench.style === id ? "on" : ""}
                  onClick={() => bench.set({ style: id })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label>
              Shell size
              <select
                value={bench.size}
                onChange={(e) => bench.setSize(Number(e.target.value) as ShellSize)}
              >
                {SHELL_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} · code {shellSpec(s).code}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Finish class
              <select
                value={bench.finish}
                onChange={(e) => bench.set({ finish: e.target.value as (typeof FINISHES)[number]["id"] })}
              >
                {FINISHES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="fine">
              Coupling {spec.threadCallout}. Accessory {spec.accCallout}.
              {bench.style === "jam" ? ` Jam nut ${spec.jamCallout}.` : ""}
            </p>
          </fieldset>

          <fieldset>
            <legend>Insert and clocking</legend>
            <label>
              Arrangement
              <select
                value={bench.arrangementId}
                onChange={(e) => bench.set({ arrangementId: e.target.value })}
              >
                {arrangements.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id} · {a.count} · #{a.sizes} · {a.service}
                  </option>
                ))}
              </select>
            </label>
            <div className="seg">
              <button type="button" className={bench.gender === "P" ? "on" : ""} onClick={() => bench.set({ gender: "P" })}>
                Pin P
              </button>
              <button type="button" className={bench.gender === "S" ? "on" : ""} onClick={() => bench.set({ gender: "S" })}>
                Socket S
              </button>
            </div>
            <div className="key-row">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={bench.keying === k ? "on" : ""}
                  onClick={() => bench.set({ keying: k })}
                >
                  {k === "N" ? "N" : k}
                </button>
              ))}
            </div>
            <p className="fine">
              Master key stays at 12 o’clock. Minor keys rotate for alternate clocking. The insert does not rotate with them.
            </p>
          </fieldset>

          <fieldset>
            <legend>Backshell and mate</legend>
            <label>
              Your backshell
              <select
                value={bench.backshell}
                onChange={(e) => bench.set({ backshell: e.target.value as BackshellKind })}
              >
                <option value="none">None</option>
                <option value="straight">Straight clamp</option>
                <option value="elbow45">45° elbow</option>
                <option value="elbow90">90° elbow</option>
                <option value="boot">Shrink-boot adapter</option>
              </select>
            </label>
            {bench.backshell !== "none" ? (
              <label className="range">
                <span>Cable bore {bench.cableDiameter.toFixed(1)} mm</span>
                <input
                  type="range"
                  min={3}
                  max={Math.max(4, spec.accMajor - 3)}
                  step={0.5}
                  value={bench.cableDiameter}
                  onChange={(e) => bench.set({ cableDiameter: Number(e.target.value) })}
                />
              </label>
            ) : null}
            {bench.style === "plug" ? (
              <label>
                Mate mount
                <select
                  value={bench.mateStyle}
                  onChange={(e) => bench.set({ mateStyle: e.target.value as ShellStyle })}
                >
                  <option value="wall">Wall mount receptacle</option>
                  <option value="jam">Jam-nut receptacle</option>
                </select>
              </label>
            ) : (
              <p className="fine">Mating half is the straight plug, opposite contact gender, same clocking.</p>
            )}
            <label>
              Mate backshell
              <select
                value={bench.mateBackshell}
                onChange={(e) => bench.set({ mateBackshell: e.target.value as BackshellKind })}
              >
                <option value="none">None</option>
                <option value="straight">Straight clamp</option>
                <option value="elbow45">45° elbow</option>
                <option value="elbow90">90° elbow</option>
                <option value="boot">Shrink-boot adapter</option>
              </select>
            </label>
          </fieldset>

          <fieldset>
            <legend>Print fit</legend>
            <label className="range">
              <span>Radial clearance {bench.clearance.toFixed(2)} mm</span>
              <input
                type="range"
                min={0}
                max={0.4}
                step={0.01}
                value={bench.clearance}
                onChange={(e) => bench.set({ clearance: Number(e.target.value) })}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={bench.printedPins}
                onChange={(e) => bench.set({ printedPins: e.target.checked })}
              />
              Print short pin bosses on pin inserts
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={bench.slotted}
                onChange={(e) => bench.set({ slotted: e.target.checked })}
              />
              Slotted flange holes
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={bench.showPanel}
                onChange={(e) => bench.set({ showPanel: e.target.checked })}
              />
              Panel template
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={bench.showMate}
                onChange={(e) => bench.set({ showMate: e.target.checked })}
              />
              Show mating connector
            </label>
            <p className="fine">
              The shell is bored through to the rear accessory thread. The straight clamp follows the AS85049/38 saddle: knurled coupling, open window, two screws. Cavity coordinates are transcribed from MIL-STD-1560C. Start around 0.18 mm clearance in PETG or nylon, and print the thread coupon before a full shell. These are form-and-fit parts, not QPL hardware.
            </p>
          </fieldset>

          <div className="exports">
            <button type="button" className="primary" disabled={packing} onClick={() => pack("all")}>
              {packing ? "Packing…" : "Download both connectors"}
            </button>
            <div className="export-row">
              <button type="button" disabled={packing} onClick={() => pack("primary")}>
                This half
              </button>
              <button type="button" disabled={packing || !bench.showMate} onClick={() => pack("mate")}>
                Mate
              </button>
              <button type="button" disabled={packing} onClick={() => pack("coupon")}>
                Thread coupon
              </button>
            </div>
            {packNote ? <p className="fine">{packNote}</p> : null}
            <p className="fine">The zip includes an STL and a .sculta script for each solid.</p>
          </div>
        </section>
      </div>
      <SourcePanel primary={primaryOpt} mate={mateOpt} showMate={bench.showMate} />
      <footer className="legal">
        <p>
          Geometry kernel: Sculta 0.4.6 (formerly Forma), copyright wrong-nebula. Unmodified. Licensed under the{" "}
          <a href="/vendor/sculta/LICENSE">GNU GPL v3 or later</a>. No warranty.{" "}
          <a href="https://github.com/wrong-nebula/sculta">Corresponding source</a>
          {" · "}
          <a href="/vendor/sculta/NOTICE">Notices</a>.
        </p>
      </footer>
    </main>
  );
}
