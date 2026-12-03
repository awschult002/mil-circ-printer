import { Link, createFileRoute } from "@tanstack/react-router";
import { StackPlate } from "@/components/diagrams";

export const Route = createFileRoute("/guide/")({
  component: GuideHome,
});

const FIELDS = [
  ["D38999", "The specification. Series III is the triple-start, scoop-proof family."],
  ["/26", "Straight plug. /20 is the wall mount. /24 is the jam-nut receptacle."],
  ["W", "Finish. W olive drab cadmium, F electroless nickel, Z zinc nickel, K and S stainless."],
  ["E", "Shell size code. E is size 17. Codes run A through J, skipping I."],
  ["35", "Insert arrangement from MIL-STD-1560. Here, layout 35 in a size 17 shell."],
  ["P", "Pin contacts. S is the socket. The socket face is the mirror of the pin drawing."],
  ["N", "Keying. N is normal. A through E move the minor keys. The master stays put."],
];

function GuideHome() {
  return (
    <article className="guide-copy">
      <h2>One turn, then it locks</h2>
      <p>
        A Series III pair is a plug and a receptacle. The plug's coupling nut carries an internal thread. The
        receptacle carries the matching external thread. Pitch is 0.100 in and lead is 0.300 in, right-hand, so one
        turn pulls the shells home. Ratchet teeth on the receptacle keep the nut from backing off.
      </p>
      <p>
        The nose of the plug is scoop-proof: a shell that comes in cocked hits shell before it hits pins. Master key
        sits at 12 o'clock. The insert does not rotate when you pick another keying. The{" "}
        <Link to="/drawings">drawing sheets</Link> are the compiled solids, one page each.
      </p>
      <StackPlate />
      <h2>Reading D38999/26WE35PN</h2>
      <ol className="decode">
        {FIELDS.map(([code, text]) => (
          <li key={code}>
            <code>{code}</code>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <h2>What the printer actually builds</h2>
      <p>
        Shell, coupling nut or jam nut, insert, backshell, a panel template, and a short thread coupon. These are
        form-and-fit prints, not qualified hardware. Radial clearance defaults to 0.18 mm. The triple-start in each
        script is one lead at the 0.300 in lead, which keeps the solid manifold. Crest, root, and lead are the Series
        III numbers.
      </p>
      <p>
        The rear of every shell is open through to the accessory thread. A straight clamp is two saddles and a window,
        not a closed tube.
      </p>
      <p className="guide-more">
        <Link to="/guide/shells">Shells and the thread</Link>
        <Link to="/guide/inserts">Inserts and keying</Link>
        <Link to="/guide/backshells">Backshells</Link>
      </p>
    </article>
  );
}
