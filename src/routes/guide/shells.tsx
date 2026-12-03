import { createFileRoute } from "@tanstack/react-router";
import { FlangeFace, JamStack, PlugSide, WallSide } from "@/components/diagrams";
import { SHELL_SIZES, shellSpec } from "@/lib/connector/spec";

export const Route = createFileRoute("/guide/shells")({
  component: ShellsPage,
});

function ShellsPage() {
  return (
    <article className="guide-copy">
      <h2>Three shells, one coupling</h2>
      <p>
        The plug, the wall mount, and the jam-nut receptacle share the triple-start. What changes is how the shell
        sits on the panel, and which half owns the external thread.
      </p>
      <div className="guide-grid">
        <PlugSide />
        <WallSide />
      </div>
      <div className="guide-grid">
        <FlangeFace />
        <JamStack />
      </div>
      <h2>The thread</h2>
      <p>
        External thread is on the receptacle. Internal thread is in the plug's coupling nut, which is its own
        solid so it can spin. Class of fit in the spec is a tight metal thread. The print opens it by the clearance
        knob, on both crest and root.
      </p>
      <p>
        Full mate is about one turn because the lead is three times the pitch. The scripts keep a single lead, a bit
        over one turn, and place the other two starts by rotating that lead 120° and 240°. That is the stable boolean.
        A longer wrapped tooth stops being a clean solid.
      </p>
      <p>
        Behind the receptacle thread is a ring of ratchet teeth. The count climbs with shell size, from 12 teeth on
        size 9 to 44 on size 25. The teeth are what the nut's detent clicks against on a real connector. Here they
        are the anti-rotation detail on the printed shell.
      </p>
      <h2>Sizes</h2>
      <p>
        Shell size is not the arrangement. Size 17 can carry layout 26 or layout 35. The letter in the part number is
        the size code. Accessory threads are metric, pitch 1 mm, from M12 on size 9 to M37 on size 25.
      </p>
      <div className="sheet-wrap">
        <table className="sheet">
          <thead>
            <tr>
              <th>Size</th>
              <th>Code</th>
              <th>Coupling</th>
              <th>Accessory</th>
              <th>Flange</th>
              <th>Jam thread</th>
            </tr>
          </thead>
          <tbody>
            {SHELL_SIZES.map((size) => {
              const spec = shellSpec(size);
              return (
                <tr key={size}>
                  <td>{size}</td>
                  <td>{spec.code}</td>
                  <td>{spec.threadCallout}</td>
                  <td>{spec.accCallout}</td>
                  <td>{spec.flange} mm</td>
                  <td>{spec.jamCallout}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="fine">
        Flange and hole figures above are size 17. The square and the hole spacing both come from this table. On a
        jam-nut shell the hex nut, not the flange, clamps the panel.
      </p>
    </article>
  );
}
