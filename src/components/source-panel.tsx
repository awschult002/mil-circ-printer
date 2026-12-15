import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { couponSources, scultaSources } from "@/lib/connector/geometry.mjs";
import { downloadBlob } from "@/lib/connector/stl";
import { insertVariant, type ConnectorJob, type InsertVariant } from "@/lib/connector/build-client";

interface ScultaScript {
  id: string;
  label: string;
  filename: string;
  code: string;
}

const KNOB = /^[A-Za-z_][A-Za-z0-9_]* = -?\d/;

/** Line numbers of the numeric parameters: the lines between "# @params" and "# @end". */
function knobLines(code: string): Set<number> {
  const lines = code.split("\n");
  const knobs = new Set<number>();
  let inParams = false;
  lines.forEach((line, i) => {
    if (line.startsWith("# @params")) inParams = true;
    else if (line.startsWith("# @end")) inParams = false;
    else if (inParams && KNOB.test(line)) knobs.add(i);
  });
  return knobs;
}

function SourceBody({ code }: { code: string }) {
  const knobs = knobLines(code);
  return (
    <pre className="src" tabIndex={0}>
      {code.split("\n").map((line, i) => (
        <div key={i} className={knobs.has(i) ? "src-line src-knob" : "src-line"}>
          {line || " "}
        </div>
      ))}
    </pre>
  );
}

export function SourcePanel({
  primary,
  mate,
  showMate,
}: {
  primary: ConnectorJob;
  mate: ConnectorJob;
  showMate: boolean;
}) {
  // The insert is shown with the facet counts that build. Until the worker answers, the default.
  const [variants, setVariants] = useState<{ yours?: InsertVariant; mate?: InsertVariant }>({});
  useEffect(() => {
    let live = true;
    setVariants({});
    insertVariant(primary)
      .then((v) => live && setVariants((cur) => ({ ...cur, yours: v })))
      .catch(() => {});
    if (showMate) {
      insertVariant(mate)
        .then((v) => live && setVariants((cur) => ({ ...cur, mate: v })))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [primary, mate, showMate]);

  const groups = useMemo(() => {
    const next = [{ id: "yours", label: "This half", parts: scultaSources(primary, variants.yours) as ScultaScript[] }];
    if (showMate) next.push({ id: "mate", label: "Mating half", parts: scultaSources(mate, variants.mate) as ScultaScript[] });
    next.push({
      id: "coupon",
      label: "Thread coupon",
      parts: couponSources({ size: primary.size, clearance: primary.clearance, pn: primary.pn }) as ScultaScript[],
    });
    return next;
  }, [primary, mate, showMate, variants]);

  const [groupId, setGroupId] = useState("yours");
  const [partId, setPartId] = useState("shell");
  const [copied, setCopied] = useState(false);

  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const part = group.parts.find((p) => p.id === partId) ?? group.parts[0];
  const lines = part.code.split("\n");
  const knobs = [...knobLines(part.code)].map((i) => lines[i].split(" = ")[0]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copyScript() {
    const text = part.code;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
  }

  function downloadOne() {
    downloadBlob(part.filename, new Blob([part.code], { type: "text/plain" }));
  }

  async function downloadAll() {
    const zip = new JSZip();
    for (const g of groups) {
      for (const src of g.parts) zip.file(src.filename, src.code);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    downloadBlob(`${primary.pn}-sculta.zip`, blob);
  }

  return (
    <section className="source-panel">
      <div className="source-head">
        <div>
          <h2>Sculta pipeline</h2>
          <p className="fine">
            Each solid is one script. Highlighted lines are the parameters. Change those, leave the rest, and paste
            the script into Sculta, or download it next to the STL. Contact coordinates and key angles stay as
            published data. The <Link to="/drawings">drawing sheet</Link> for each solid comes from that same compile.
          </p>
        </div>
        <button type="button" onClick={downloadAll}>
          Download all scripts
        </button>
      </div>

      <div className="seg" role="tablist" aria-label="Which connector">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={g.id === group.id}
            className={g.id === group.id ? "on" : ""}
            onClick={() => {
              setGroupId(g.id);
              setPartId(g.parts[0]?.id ?? "shell");
              setCopied(false);
            }}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div className="seg" role="tablist" aria-label="Which solid">
        {group.parts.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === part.id}
            className={p.id === part.id ? "on" : ""}
            onClick={() => {
              setPartId(p.id);
              setCopied(false);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <p className="src-meta">
        <span className="src-file">{part.filename}</span>
        <span>{knobs.length ? `Knobs: ${knobs.join(", ")}` : "No knobs"}</span>
      </p>
      <SourceBody code={part.code} />
      <div className="export-row">
        <button type="button" className="primary" onClick={copyScript}>
          {copied ? "Copied" : "Copy script"}
        </button>
        <button type="button" onClick={downloadOne}>
          Download .sculta
        </button>
      </div>
    </section>
  );
}
