import { arrangement } from "@/lib/connector/geometry.mjs";
import { keyAngles, type KeyLetter, type ShellSize } from "@/lib/connector/spec";

const SIZE_COLOR: Record<string, string> = {
  "22D": "var(--color-contact-22)",
  "23": "var(--color-contact-22)",
  "20": "var(--color-contact-20)",
  "16": "var(--color-contact-16)",
  "12": "var(--color-contact-12)",
  "10": "var(--color-contact-8)",
  "8": "var(--color-contact-8)",
};

export function FaceDiagram({
  arrangementId,
  size,
  gender,
  keying,
  style,
}: {
  arrangementId: string;
  size: ShellSize;
  gender: "P" | "S";
  keying: KeyLetter;
  style: "plug" | "wall" | "jam";
}) {
  const arr = arrangement(arrangementId);
  const mirrorKeys = style === "plug";
  const mirrorContacts = gender === "S";
  const contacts = arr?.contacts ?? [];
  let maxR = 4;
  for (const c of contacts) maxR = Math.max(maxR, Math.hypot(c.x, c.y) + 1.4);
  const r = maxR + 2.2;
  const vb = r + 6;
  const angles = keyAngles(size, keying);

  const pt = (deg: number, radius: number, mirror: boolean) => {
    const t = (deg * Math.PI) / 180;
    const x = (mirror ? -1 : 1) * Math.sin(t) * radius;
    const y = -Math.cos(t) * radius;
    return [x, y] as const;
  };

  return (
    <svg viewBox={`${-vb} ${-vb} ${vb * 2} ${vb * 2}`} className="face-svg" role="img" aria-label="Insert mating face">
      <circle cx="0" cy="0" r={r} className="face-ring" />
      <circle cx="0" cy="0" r={r - 1.3} className="face-bore" />
      {angles.map((deg) => {
        const [x, y] = pt(deg, r - 0.2, mirrorKeys);
        const [x2, y2] = pt(deg, r + 2.4, mirrorKeys);
        return <line key={deg} x1={x} y1={y} x2={x2} y2={y2} className="face-minor" />;
      })}
      <rect x={-1.5} y={-r - 3.1} width="3" height="3.4" rx="0.4" className="face-master" />
      {contacts.map((c: { id: string; x: number; y: number; size: string }) => {
        const x = (mirrorContacts ? -c.x : c.x);
        const y = -c.y;
        const rad = c.size === "8" || c.size === "12" || c.size === "10" ? 1.15 : c.size === "16" ? 0.85 : 0.62;
        return (
          <g key={c.id}>
            <circle cx={x} cy={y} r={rad} fill={SIZE_COLOR[c.size] ?? "var(--contact-20)"} />
            {contacts.length <= 26 ? (
              <text x={x} y={y + 0.35} textAnchor="middle" fontSize="1.15" className="face-id">
                {c.id}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
