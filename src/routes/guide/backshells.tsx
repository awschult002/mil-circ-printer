import { createFileRoute } from "@tanstack/react-router";
import { ClampPlate, ElbowPlates } from "@/components/diagrams";
import { SHELL_SIZES, shellSpec } from "@/lib/connector/spec";

export const Route = createFileRoute("/guide/backshells")({
  component: BackshellsPage,
});

function BackshellsPage() {
  return (
    <article className="guide-copy">
      <h2>The rear thread is metric</h2>
      <p>
        Every shell ends in an accessory thread, pitch 1 mm, class 6g. The backshell coupling screws onto that thread.
        It is not the triple-start. Size 17 is M25×1. The range runs M12 on size 9 to M37 on size 25.
      </p>
      <div className="sheet-wrap">
        <table className="sheet">
          <thead>
            <tr>
              <th>Size</th>
              <th>Accessory</th>
            </tr>
          </thead>
          <tbody>
            {SHELL_SIZES.map((size) => {
              const spec = shellSpec(size);
              return (
                <tr key={size}>
                  <td>{size}</td>
                  <td>{spec.accCallout}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>Straight clamp</h2>
      <p>
        The straight style follows the AS85049/38 cable clamp. A knurled coupling, two saddles, an open window, and
        two screws that pull the saddles onto the cable. It is not a tube with a lug. For size 17 the model targets a
        coupling outside diameter of 35.7 mm and an overall length of about 43 mm, under the 43.4 mm maximum in that
        envelope. Cable entry on that size is roughly 7 mm to 16 mm. The cable knob in the script is the bore you
        print.
      </p>
      <ClampPlate />
      <ol className="callouts">
        <li>Knurled coupling. This is the nut that threads onto the shell.</li>
        <li>Saddle. One above the cable and one below.</li>
        <li>Window. The cable is open to the side so a tie or a band can land on it.</li>
        <li>Clamp screws. They close the two saddles. They do not hold the backshell on the shell.</li>
      </ol>
      <h2>Elbows and the boot</h2>
      <p>
        A 45° backshell keeps the saddles and turns the cable off the shell axis. A 90° backshell does the same turn
        in a right angle, with the bend set so the outlet clears the coupling nut. The boot is a cone: glue or
        heat-shrink grabs the outside, the cable passes through the bore. All three are separate solids from the shell.
      </p>
      <ElbowPlates />
      <h2>Order from the wire</h2>
      <p>
        Cable, then clamp or boot, then the accessory thread, then the shell barrel, then the insert, then the mating
        face. On a wall mount the square flange bolts to the panel. On a jam-nut mount the hex nut clamps the panel
        from the back and there is no flange. The plug has neither. You turn its coupling nut.
      </p>
      <p className="fine">
        The explode slider on the bench pulls these solids apart in that order. The zip of a connector contains an STL
        and the Sculta script for each one.
      </p>
    </article>
  );
}
