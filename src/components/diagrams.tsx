import type { ReactNode } from "react";
import { keyAngles, shellSpec } from "@/lib/connector/spec";

function Plate({
  label,
  viewBox,
  children,
  legend,
}: {
  label: string;
  viewBox: string;
  children: ReactNode;
  legend?: string[];
}) {
  return (
    <figure className="plate">
      <svg viewBox={viewBox} className="fig" role="img" aria-label={label}>
        {children}
      </svg>
      <figcaption>{label}</figcaption>
      {legend ? (
        <ol className="legend">
          {legend.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      ) : null}
    </figure>
  );
}

function Tag({ x, y, children, anchor = "middle" }: { x: number | string; y: number | string; children: string; anchor?: "middle" | "start" | "end" }) {
  return (
    <text x={x} y={y} textAnchor={anchor} className="fig-label" fontSize="14">
      {children}
    </text>
  );
}

/** Exploded plug and wall receptacle. Mating faces point at each other. */
export function StackPlate() {
  return (
    <figure className="plate">
      <svg viewBox="0 0 920 260" className="fig" role="img" aria-label="Exploded plug and wall receptacle">
      <line x1="16" y1="128" x2="900" y2="128" className="fig-ghost" />
      <rect x="18" y="112" width="54" height="32" rx="10" className="fig-body" />
      <rect x="86" y="86" width="42" height="84" className="fig-body" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={92 + i * 4.2} y1="92" x2={92 + i * 4.2} y2="164" className="fig-tick" />
      ))}
      <rect x="128" y="82" width="92" height="18" rx="2" className="fig-body" />
      <rect x="128" y="156" width="92" height="18" rx="2" className="fig-body" />
      <circle cx="154" cy="91" r="5" className="fig-cut" />
      <circle cx="196" cy="91" r="5" className="fig-cut" />
      <circle cx="154" cy="165" r="5" className="fig-cut" />
      <circle cx="196" cy="165" r="5" className="fig-cut" />
      <rect x="236" y="108" width="40" height="40" className="fig-body" />
      {Array.from({ length: 5 }, (_, i) => (
        <line key={i} x1={242 + i * 6} y1="108" x2={242 + i * 6} y2="148" className="fig-tick" />
      ))}
      <rect x="276" y="96" width="84" height="64" className="fig-body" />
      <rect x="360" y="82" width="34" height="92" className="fig-body" />
      <polygon points="412,64 464,64 474,78 474,178 464,192 412,192 402,178 402,78" className="fig-nut" />
      <rect x="418" y="96" width="40" height="64" className="fig-ghost" />
      <rect x="508" y="80" width="72" height="96" className="fig-body" />
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={514 + i * 8} y1="80" x2={514 + i * 8} y2="176" className="fig-tick" />
      ))}
      <rect x="548" y="168" width="6" height="10" className="fig-key" />
      <rect x="560" y="168" width="6" height="10" className="fig-key" />
      <rect x="580" y="36" width="16" height="184" className="fig-nut" />
      <rect x="596" y="100" width="52" height="56" className="fig-body" />
      <rect x="648" y="108" width="34" height="40" className="fig-body" />
      <rect x="708" y="20" width="14" height="78" className="fig-cut" />
      <rect x="708" y="170" width="14" height="78" className="fig-cut" />
    </svg>
      <figcaption>Exploded pair. The nut spins onto the receptacle. Clamp and panel are their own solids.</figcaption>
      <ol className="legend">
        <li>Cable</li>
        <li>Clamp, open window</li>
        <li>Plug shell</li>
        <li>Coupling nut</li>
        <li>Receptacle, teeth, flange</li>
        <li>Panel</li>
      </ol>
    </figure>
  );
}

export function PlugSide() {
  return (
    <Plate
      label="Plug, D38999/26. The nut is a separate solid and carries the internal thread."
      viewBox="0 0 460 200"
      legend={["Accessory thread", "Barrel", "Nose, master key on top", "Coupling nut"]}
    >
      <rect x="28" y="48" width="70" height="36" className="fig-body" />
      <rect x="98" y="34" width="120" height="64" className="fig-body" />
      <rect x="218" y="18" width="52" height="96" className="fig-body" />
      <rect x="236" y="14" width="14" height="10" className="fig-key" />
      <polygon points="300,8 390,8 404,24 404,148 390,164 300,164 286,148 286,24" className="fig-nut" />
      <rect x="312" y="36" width="64" height="80" className="fig-ghost" />
    </Plate>
  );
}

export function WallSide() {
  return (
    <Plate
      label="Wall mount, D38999/20. Square flange, external triple-start, ratchet teeth."
      viewBox="0 0 420 180"
      legend={["Mating thread", "Ratchet teeth", "Flange", "Accessory thread"]}
    >
      <rect x="24" y="28" width="140" height="124" className="fig-body" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={34 + i * 12} y1="28" x2={34 + i * 12} y2="152" className="fig-tick" />
      ))}
      <rect x="132" y="140" width="8" height="12" className="fig-key" />
      <rect x="148" y="140" width="8" height="12" className="fig-key" />
      <rect x="164" y="58" width="28" height="64" className="fig-nut" />
      <rect x="192" y="40" width="16" height="100" className="fig-nut" />
      <rect x="208" y="66" width="80" height="48" className="fig-body" />
      <rect x="288" y="76" width="52" height="28" className="fig-body" />
    </Plate>
  );
}

/** Front view opened up so the four holes stay readable. Numbers are size 17. */
export function FlangeFace() {
  const spec = shellSpec(17);
  return (
    <Plate
      label={`Size 17 flange is ${spec.flange} mm across. Holes sit on a ${spec.holeSpacingFront} mm square; slotted holes run in along the diagonals to ${spec.holeSpacingRear} mm.`}
      viewBox="0 0 220 220"
    >
      <rect x="28" y="28" width="164" height="164" className="fig-body" />
      <circle cx="110" cy="110" r="58" className="fig-cut" />
      <circle cx="110" cy="110" r="40" className="fig-bore" />
      <rect x="102" y="46" width="16" height="14" className="fig-key" />
      <circle cx="62" cy="70" r="9" className="fig-cut" />
      <circle cx="158" cy="70" r="9" className="fig-cut" />
      <circle cx="62" cy="150" r="9" className="fig-cut" />
      <circle cx="158" cy="150" r="9" className="fig-cut" />
      <Tag x="110" y="18">master key</Tag>
      <Tag x="110" y="208">mating face</Tag>
    </Plate>
  );
}

export function JamStack() {
  const spec = shellSpec(17);
  const flats = 86;
  const r = flats / Math.sqrt(3);
  const cx = 118;
  const cy = 100;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(" ");
  return (
    <Plate
      label={`Jam nut for size 17. Across flats ${spec.jamHex} mm, panel thread ${spec.jamCallout}.`}
      viewBox="0 0 420 180"
      legend={["Hex jam nut", "Panel", "Receptacle"]}
    >
      <polygon points={pts} className="fig-nut" />
      <circle cx={cx} cy={cy} r="28" className="fig-cut" />
      <rect x="210" y="16" width="12" height="148" className="fig-cut" />
      <rect x="222" y="58" width="70" height="60" className="fig-body" />
      <rect x="292" y="36" width="90" height="104" className="fig-body" />
    </Plate>
  );
}

function clock(letter: "N" | "A", ox: number) {
  const r = 62;
  const cx = ox;
  const cy = 92;
  const angles = keyAngles(17, letter);
  const pt = (deg: number, radius: number) => {
    const t = (deg * Math.PI) / 180;
    return [cx + Math.sin(t) * radius, cy - Math.cos(t) * radius] as const;
  };
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="fig-body" />
      <circle cx={cx} cy={cy} r={r - 16} className="fig-bore" />
      <rect x={cx - 8} y={cy - r - 8} width="16" height="14" className="fig-key" />
      {angles.map((deg) => {
        const [x1, y1] = pt(deg, r - 16);
        const [x2, y2] = pt(deg, r + 6);
        return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} className="fig-minor" />;
      })}
      <Tag x={cx} y={186}>{letter === "N" ? "N normal" : "A alternate"}</Tag>
    </g>
  );
}

export function KeyClocks() {
  return (
    <Plate label="Shell size 17, receptacle mating face. The wide master key stays at 12. Only the minor keys move." viewBox="0 0 360 200">
      {clock("N", 100)}
      {clock("A", 260)}
    </Plate>
  );
}

export function ClampPlate() {
  return (
    <Plate label="Straight clamp in the AS85049/38 envelope. The cable sits in the open window, not in a closed tube." viewBox="0 0 460 200">
      <rect x="24" y="48" width="78" height="104" className="fig-body" />
      {Array.from({ length: 10 }, (_, i) => (
        <line key={i} x1={32 + i * 6.4} y1="56" x2={32 + i * 6.4} y2="144" className="fig-tick" />
      ))}
      <circle cx="48" cy="36" r="11" className="fig-key" />
      <text x="48" y="40" textAnchor="middle" className="fig-num" fontSize="12">1</text>
      <rect x="102" y="44" width="150" height="22" rx="2" className="fig-body" />
      <rect x="102" y="134" width="150" height="22" rx="2" className="fig-body" />
      <circle cx="250" cy="36" r="11" className="fig-key" />
      <text x="250" y="40" textAnchor="middle" className="fig-num" fontSize="12">2</text>
      <circle cx="148" cy="100" r="11" className="fig-key" />
      <text x="148" y="104" textAnchor="middle" className="fig-num" fontSize="12">3</text>
      <circle cx="168" cy="55" r="7" className="fig-cut" />
      <circle cx="214" cy="55" r="7" className="fig-cut" />
      <circle cx="168" cy="145" r="7" className="fig-cut" />
      <circle cx="214" cy="145" r="7" className="fig-cut" />
      <circle cx="214" cy="28" r="11" className="fig-key" />
      <text x="214" y="32" textAnchor="middle" className="fig-num" fontSize="12">4</text>
      <rect x="268" y="78" width="70" height="44" rx="16" className="fig-body" />
    </Plate>
  );
}

export function ElbowPlates() {
  return (
    <div className="guide-grid">
      <Plate label="45° elbow. Same clamp, cable leaves on a bend." viewBox="0 0 240 180">
        <rect x="16" y="96" width="54" height="52" className="fig-body" />
        <path d="M70 122 H120 A40 40 0 0 1 148 82 V40" className="fig-elbow" />
        <rect x="132" y="16" width="32" height="28" className="fig-body" />
      </Plate>
      <Plate label="90° elbow. The outlet clears the coupling nut." viewBox="0 0 240 180">
        <rect x="16" y="96" width="54" height="52" className="fig-body" />
        <path d="M70 122 H130 V36" className="fig-elbow" />
        <rect x="114" y="14" width="32" height="28" className="fig-body" />
      </Plate>
      <Plate label="Shrink-boot adapter. A bored cone for the sleeve." viewBox="0 0 240 180">
        <rect x="20" y="70" width="48" height="56" className="fig-body" />
        <polygon points="68,74 150,96 150,100 68,122" className="fig-body" />
        <polygon points="78,88 140,98 140,98 78,108" className="fig-ghost" />
      </Plate>
    </div>
  );
}
