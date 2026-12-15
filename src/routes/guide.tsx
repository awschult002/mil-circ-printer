import { Outlet, createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/guide")({
  component: GuideLayout,
});

const TABS = [
  { to: "/guide", label: "Overview", exact: true },
  { to: "/guide/shells", label: "Shells", exact: false },
  { to: "/guide/inserts", label: "Inserts", exact: false },
  { to: "/guide/backshells", label: "Backshells", exact: false },
] as const;

function GuideLayout() {
  return (
    <main className="bench guide">
      <header className="bench-head">
        <div className="brand">
          <img className="brand-mark" src="/icon-192.png" alt="" width={48} height={48} />
          <div>
            <p className="eyebrow">MIL-DTL-38999 · Series III</p>
            <h1>How the parts fit</h1>
            <p className="bench-links">
              <Link to="/">Back to the printer</Link>
            </p>
          </div>
        </div>
      </header>
      <nav className="seg guide-nav" aria-label="Guide">
        {TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.exact }}
            className="guide-tab"
            activeProps={{ className: "guide-tab on" }}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Outlet />
      <footer className="legal">
        <p>
          Figures on these pages are original schematics from the interface data in this app, not scans of a catalog.
          Geometry kernel: Sculta 0.4.6 (formerly Forma), copyright wrong-nebula. Unmodified.{" "}
          <a href="/vendor/sculta/LICENSE">GNU GPL v3 or later</a>. No warranty.{" "}
          <a href="https://github.com/wrong-nebula/sculta">Corresponding source</a>.
        </p>
      </footer>
    </main>
  );
}
