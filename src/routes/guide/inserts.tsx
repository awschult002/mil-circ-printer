import { createFileRoute } from "@tanstack/react-router";
import { FaceDiagram } from "@/components/face-diagram";
import { KeyClocks } from "@/components/diagrams";
import { PIN_DIA } from "@/lib/connector/spec";

export const Route = createFileRoute("/guide/inserts")({
  component: InsertsPage,
});

const DIAMETERS = Object.entries(PIN_DIA);

function InsertsPage() {
  return (
    <article className="guide-copy">
      <h2>The insert is a map, not a clock</h2>
      <p>
        Contact positions come from MIL-STD-1560. The drawing is the pin mating face: looking at the pins, with the
        master key at 12 o'clock. A socket insert mirrors left and right so each socket meets its pin. The shell
        keys do not spin the insert. Lettering on a real insert stays upright while the minor keys move.
      </p>
      <KeyClocks />
      <p>
        Normal keying is N. Alternate positions are A, B, C, D, and E. There are three angle groups: size 9, sizes 11
        through 15, and sizes 17 through 25. The wide key is the master. The four marks are the minor keys. On the
        plug those keyways are mirrored, because you are looking at the other mating face.
      </p>
      <h2>Layout 17-26</h2>
      <p>
        Twenty-six size-20 contacts, service rating I. The face on the bench is this same map. Pin on the left, socket
        on the right.
      </p>
      <div className="guide-faces">
        <div>
          <FaceDiagram arrangementId="17-26" size={17} gender="P" keying="N" style="wall" />
          <p className="fine">Pin face, keying N. Matches the standard drawing.</p>
        </div>
        <div>
          <FaceDiagram arrangementId="17-26" size={17} gender="S" keying="N" style="plug" />
          <p className="fine">Socket face in the plug. Contacts and keyways both mirrored.</p>
        </div>
      </div>
      <h2>Contact sizes</h2>
      <p>
        The arrangement name only says how many of each size. A printed pin insert can grow short bosses at these
        diameters. They are for fit and for finding the cavity, not crimp contacts.
      </p>
      <div className="sheet-wrap">
        <table className="sheet">
          <thead>
            <tr>
              <th>Size</th>
              <th>Pin diameter</th>
            </tr>
          </thead>
          <tbody>
            {DIAMETERS.map(([size, dia]) => (
              <tr key={size}>
                <td>#{size}</td>
                <td>{dia.toFixed(2)} mm</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine">
        Service rating on the layout (M, I, II, and the rest) is a voltage class from the standard. It does not change
        the shell envelope. The printer stores it with the arrangement so the face card can show it.
      </p>
    </article>
  );
}
