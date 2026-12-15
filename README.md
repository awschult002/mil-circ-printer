# Mil Circ Printer

Form-and-fit models of MIL-DTL-38999 Series III circular connectors. Pick a shell (plug D38999/26, wall /20, jam /24), size 9–25, a MIL-STD-1560 insert, keying, and a backshell. The page compiles each solid in the browser and exports STL, the Sculta script, and a four-view drawing sheet.

These are print models for form and fit. They are not QPL parts, and they are not catalog drawings. They are not certified, and they are not a substitute for qualified MIL-DTL-38999 hardware.

## Run

```bash
npm install
npm run dev
```

The dev server listens on port 8080. Use Node 22 or newer (developed on Node 24).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 8080. |
| `npm run build` | Production build. Writes `.vercel/output/`, with the static site in `.vercel/output/static/`. |
| `npm run preview` | Serves the production build locally. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run lint` | ESLint. |
| `npm test` | Node test runner over `scripts/` and `src/`. |
| `npm run check:sculta` | Builds every part script with Sculta `--strict --critique` at every shell size, at the default print fit. Fails unless each part is one watertight solid. |
| `npm run check:sculta -- --wide` | The same, plus the print-fit extremes (clearance 0, 0.05, 0.4, and cable 3). |
| `npm run check:mate` | Mates a plug with each receptacle style at every size and measures the volume each pair of parts shares. Fails if any parts interfere. |

## Production output

`npm run build` prerenders the six pages (`/`, `/drawings`, `/guide`, `/guide/shells`, `/guide/inserts`, `/guide/backshells`) into `index.html` files under `.vercel/output/static/`, next to the JS, CSS and `vendor/sculta/sculta.wasm`. Asset and WASM paths are root-absolute (`/assets/...`, `/vendor/sculta/sculta.wasm`), so it has to be served from a domain root, not a sub-path. The WASM is loaded with `fetch` and `WebAssembly.instantiate`, so it does not need the `application/wasm` MIME type. Compilation stays in the browser. The page loads `/vendor/sculta/sculta.wasm`, the only copy of the WASM in the build, and evaluates the Sculta script locally. Changing a dimension does not send the script anywhere.

## What is modeled

- Shells, coupling nut, square flange, hex jam nut, through-bore, insert, and a panel template.
- Contact patterns use signed MIL-STD-1560 coordinates.
- Coupling thread is the Series III triple-start inch thread (0.1P-0.3L-TS, 60° stub flanks, right hand). Each start is a swept tooth sized from the MIL-DTL-38999K Fig. 3 thread limits (class 2A on the receptacle, 2B in the nut). Master key is at 12 o'clock; plug key angles run clockwise and receptacle keyway angles counter-clockwise, as in Fig. 6.
- Straight clamp follows the AS85049/38 envelope (knurled coupling, two saddles, open window, two screws). Elbows and the shrink boot are envelope models and are not tied to a slash number.
- Default print clearance is 0.18 mm.

Drawing sheets are Sculta's front, right, top, and isometric export of the same compile as the mesh, in millimeters. A few envelopes are checked against the size table: coupling-nut OD, wall flange, jam flange, straight-clamp OD and length, and jam-nut hex.

## Sculta scripts

Every part is one parametric Sculta-Pipe script in `src/sculta/parts`. A shell size is only a different set of parameter values; the geometry does not change.

- `src/sculta/lib/` holds the shared helpers: `common.sculta` (units, keys, slots, metric threads), `threads.sculta` (the swept three-start and single-start threads) and `backshell.sculta` (coupling ring and saddle clamp).
- Each part script starts with a `# @params` … `# @end` block of plain `name = value` lines. The defaults are size 17, so a script runs on its own: `cat src/sculta/lib/*.sculta src/sculta/parts/receptacle-wall.sculta | npx sculta eval --strict -`.
- `src/lib/connector/part-params.ts` reads the size tables in `spec.ts` and writes each script's parameters. It refuses a parameter name the script does not declare.
- `src/lib/connector/geometry.mjs` picks the parts for a build, runs them and returns meshes and drawings. An insert that the kernel rejects is retried with other facet counts (see Known limits).
- All parts of one half share a frame: Z = 0 is the mating plane and +Z points out of the mating face. The viewer turns the mating half about Y to mate it.

Size tables cite their sources at the top of `spec.ts`: MIL-DTL-38999K (Figs. 3 and 6) and the Glenair D38999/20, /24 and /26 sheets.

### Add a shell size

1. Add the size to `SHELL_SIZES` in `src/lib/connector/spec.ts` and fill in every per-size table there (thread limits, bore, keyways, flange, jam nut, accessory thread, clamp envelope). Cite the source.
2. Add the insert arrangements for that size to `src/data/inserts.json`.
3. Run `npm run check:sculta <size>`.

### Add a part

1. Add `src/sculta/parts/<part>.sculta` with a `# @params` … `# @end` block. Shared helpers live in `src/sculta/lib/`.
2. Add a `<part>Params(opt)` function in `src/lib/connector/part-params.ts` that returns a value for each declared parameter.
3. Register the part in `connectorParts` (or `couponParts`) in `src/lib/connector/geometry.mjs`, with its `id`, label, download file name and script name.
4. Add it to the build list in `scripts/check-sculta.mjs` if no existing build uses it, then run `npm run check:sculta`.

## Known limits

- Some axial lengths are chosen for printing and are not taken from the standard: plug nose length, receptacle insert depth, jam flange thickness. They are marked in `part-params.ts`.
- Insert 25-37 has contacts H and C at the same position in `src/data/inserts.json`. This is unverified.
- The M x 1 accessory threads are not clocked. The anti-rotation teeth are not modeled.
- The receptacle keyways are J opened by the print clearance, but never deeper than 0.4 mm under the coupling thread's root. At the larger sizes and clearances that keeps them a little under J; the plug keys still clear them.
- The coupling nut's shoulder room stays 0.1 mm inside its thread-groove roots, so at large clearances it opens less than the full clearance around the plug shoulder.
- The elbow outlet bore runs through the outlet collar only. The cable passes between the saddles, which close on the cable diameter.
- Sculta 0.4.6 sometimes rejects an insert cut or pin union as non-manifold, and which cuts it rejects changes with the facet count. `buildConnector` therefore tries up to nine facet-count variants for the insert (`INSERT_VARIANTS` in `geometry.mjs`) and keeps the first that builds. In a full sweep (every arrangement, both genders, plug and receptacle, clearance 0 to 0.2 and 0.4) all 6776 distinct inserts build; 73 of them (about 1%) need a variant after the first. The downloaded and copied `.sculta` insert script is written with the variant that built (`resolveSources` / `insertVariantFor` in `geometry.mjs`, asked of the build worker), so it runs unchanged in Sculta; its `cavity_segs` and `pin_segs` lines show which variant that was.
- `npm run check:mate` checks one mated pair per size, receptacle style and clearance (0, 0.18, 0.4), with the arrangement that has the most contacts and no backshell. At zero clearance the coupling threads are line to line and overlap by up to about 0.2 mm³ (size 25); those fits are reported, not failed.

## License

Mil Circ Printer is released under the GNU GPL v3 or later, the license of the Sculta kernel it runs.

The kernel in `public/vendor/sculta/sculta.wasm` is the unmodified Sculta 0.4.6 module from [sculta-3d](https://github.com/wrong-nebula/sculta) (GPL-3.0-or-later). Sculta was published as Forma (npm `forma-3d`) before the rename. `src/lib/connector/sculta-engine.mjs` fetches that module and runs it with the package's own, unmodified `sculta-3d/edge` classes. `npm test` checks that the served WASM and license are byte copies of the installed package. See `public/vendor/sculta/LICENSE` and `public/vendor/sculta/NOTICE`.

Meshes and sheets you export are data produced by running the program. They are not the Sculta program.
