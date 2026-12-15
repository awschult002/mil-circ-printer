import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import {
  cancelPreview,
  drawConnector,
  nextPreviewEpoch,
  type ConnectorJob,
  type DrawingSheet,
} from "@/lib/connector/build-client";
import { couponSources, scultaSources } from "@/lib/connector/geometry.mjs";
import { downloadBlob } from "@/lib/connector/stl";
import { useBench, type ShellStyle } from "@/lib/connector/store";
import { partNumber } from "@/lib/connector/spec";

export const Route = createFileRoute("/drawings")({ component: DrawingsPage });

interface Planned {
  id: string;
  label: string;
}

function DrawingImg({ svg, label }: { svg: string; label: string }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), [svg]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img className="draw-sheet" src={url} alt={`${label} drawing: front, right, top, and isometric`} />;
}

function DrawingsPage() {
  const bench = useBench();
  const [half, setHalf] = useState<"primary" | "mate">("primary");
  const [sheets, setSheets] = useState<DrawingSheet[]>([]);
  const [phase, setPhase] = useState<"drawing" | "ready" | "error">("drawing");
  const [error, setError] = useState<string | null>(null);

  const mateStyle: ShellStyle = bench.style === "plug" ? bench.mateStyle : "plug";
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
    gender: bench.gender === "P" ? "S" : "P",
    keying: bench.keying,
  });

  const opt = useMemo<ConnectorJob>(() => {
    const mate = half === "mate";
    return {
      size: bench.size,
      arrangementId: bench.arrangementId,
      keying: bench.keying,
      clearance: bench.clearance,
      printedPins: bench.printedPins,
      slotted: bench.slotted,
      style: mate ? mateStyle : bench.style,
      gender: mate ? (bench.gender === "P" ? "S" : "P") : bench.gender,
      backshell: mate ? bench.mateBackshell : bench.backshell,
      cableDiameter: mate ? bench.mateCableDiameter : bench.cableDiameter,
      panel: !mate && bench.showPanel && bench.style !== "plug",
      pn: mate ? matePn : pn,
    };
  }, [bench, half, matePn, mateStyle, pn]);

  const planned = useMemo<Planned[]>(() => {
    const parts = scultaSources(opt) as Planned[];
    const coupons = couponSources({ size: opt.size, clearance: opt.clearance, pn: opt.pn }) as Planned[];
    return [...parts, ...coupons];
  }, [opt]);

  useEffect(() => {
    const epoch = nextPreviewEpoch();
    let live = true;
    setSheets([]);
    setPhase("drawing");
    setError(null);
    drawConnector(opt, epoch, (sheet) => {
      if (live) setSheets((prev) => [...prev, sheet]);
    })
      .then(() => {
        if (live) setPhase("ready");
      })
      .catch((err: unknown) => {
        if (!live) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setPhase("error");
        setError(err instanceof Error ? err.message : "The drawing failed");
      });
    return () => {
      live = false;
      cancelPreview();
    };
  }, [opt]);

  async function downloadAll() {
    const zip = new JSZip();
    for (const sheet of sheets) zip.file(sheet.filename, sheet.svg);
    const blob = await zip.generateAsync({ type: "blob" });
    downloadBlob(`${opt.pn}-drawings.zip`, blob);
  }

  const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));

  return (
    <main className="bench">
      <header className="bench-head">
        <div className="brand">
          <img className="brand-mark" src="/icon-192.png" alt="" width={48} height={48} />
          <div>
            <p className="eyebrow">MIL-DTL-38999 · Series III</p>
            <h1>Drawings</h1>
            <p className="bench-links">
              <Link to="/">Printer</Link>
              <Link to="/guide">How the parts fit</Link>
            </p>
          </div>
        </div>
        <div className="pn-block">
          <span className="pn-label">{half === "mate" ? "Mating half" : "Your half"}</span>
          <strong className="pn">{opt.pn}</strong>
        </div>
      </header>

      <p className="fine draw-lead">
        Each sheet is Sculta's drawing of that solid, exported from the same compile as the mesh: front, right, top,
        and an isometric. The kernel writes the numbers as meters. These models are millimeters, so the sheet is
        labeled mm. Compare the envelope with the size table, not with a catalog scan.
      </p>

      <div className="draw-bar">
        <div className="seg" role="tablist" aria-label="Which half">
          <button type="button" className={half === "primary" ? "on" : ""} onClick={() => setHalf("primary")}>
            This half
          </button>
          <button type="button" className={half === "mate" ? "on" : ""} onClick={() => setHalf("mate")}>
            Mating half
          </button>
        </div>
        <button type="button" disabled={phase !== "ready" || sheets.length === 0} onClick={downloadAll}>
          Download all sheets
        </button>
      </div>

      <nav className="seg" aria-label="Solids">
        {planned.map((part) => (
          <a key={part.id} className="guide-tab" href={`#draw-${part.id}`}>
            {part.label}
          </a>
        ))}
      </nav>

      {error ? <p className="viewport-error draw-error">{error}</p> : null}
      {phase === "drawing" ? (
        <p className="fine">
          Drawing {Math.min(sheets.length + 1, planned.length)} of {planned.length}. The page stays usable while Sculta
          finishes each solid.
        </p>
      ) : null}

      {planned.map((part) => {
        const sheet = byId.get(part.id);
        return (
          <article key={part.id} id={`draw-${part.id}`} className="draw-card">
            <div className="source-head">
              <div>
                <h2>{part.label}</h2>
                <p className="src-meta">
                  <span className="src-file">{sheet ? sheet.filename : "Drawing…"}</span>
                </p>
              </div>
              {sheet ? (
                <button
                  type="button"
                  onClick={() => downloadBlob(sheet.filename, new Blob([sheet.svg], { type: "image/svg+xml" }))}
                >
                  Download SVG
                </button>
              ) : null}
            </div>
            {sheet ? (
              <>
                <DrawingImg svg={sheet.svg} label={sheet.label} />
                <table className="draw-checks">
                  <tbody>
                    {sheet.checks.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td className={row.ok === false ? "check-fail" : undefined}>
                          {row.ok === true ? "Matches. " : row.ok === false ? "Off the table. " : ""}
                          {row.detail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <p className="fine">Waiting for this solid to compile.</p>
            )}
          </article>
        );
      })}

      <footer className="legal">
        <p>
          Drawing export is Sculta 0.4.6 (formerly Forma), copyright wrong-nebula. Unmodified WASM.{" "}
          <a href="/vendor/sculta/LICENSE">GNU GPL v3 or later</a>. No warranty.{" "}
          <a href="https://github.com/wrong-nebula/sculta">Corresponding source</a>.
        </p>
      </footer>
    </main>
  );
}
