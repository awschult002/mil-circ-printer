# Mil Circ Printer

Form-and-fit models of MIL-DTL-38999 Series III circular connectors. Pick a shell (plug D38999/26, wall /20, jam /24), size 9–25, a MIL-STD-1560 insert, keying, and a backshell. The page compiles each solid in the browser and exports STL, the Forma script, and a four-view drawing sheet.

These are print models for form and fit. They are not QPL parts, and they are not catalog drawings.

## Run

```bash
npm install
npm run dev
```

The dev server listens on port 8080. `npm run build` is the production build.

Compilation stays in the browser. The page loads `/vendor/forma/forma.wasm` and evaluates the Forma script locally. Changing a dimension does not send the script anywhere.

## What is modeled

- Shells, coupling nut, square flange, hex jam nut, through-bore, insert, and a panel template.
- Contact patterns use signed MIL-STD-1560 coordinates.
- Coupling thread is the Series III triple-start inch thread (0.1P-0.3L-TS, 60° stub flanks, right hand). Each start is a swept tooth sized from the MIL-DTL-38999K Fig. 3 thread limits (class 2A on the receptacle, 2B in the nut). Master key is at 12 o'clock; plug key angles run clockwise and receptacle keyway angles counter-clockwise, as in Fig. 6.
- Straight clamp follows the AS85049/38 envelope (knurled coupling, two saddles, open window, two screws). Elbows and the shrink boot are envelope models and are not tied to a slash number.
- Default print clearance is 0.18 mm.

Drawing sheets are Forma's front, right, top, and isometric export of the same compile as the mesh, in millimeters. A few envelopes are checked against the size table: coupling-nut OD, wall flange, jam flange, straight-clamp OD and length, and jam-nut hex.

## Forma scripts

Every part is one parametric Forma script in `src/forma/parts`. A shell size is only a different set of parameter values; the geometry does not change.

- `src/forma/lib/` holds the shared helpers: `common.forma` (units, keys, slots, metric threads), `threads.forma` (the swept three-start and single-start threads) and `backshell.forma` (coupling ring and saddle clamp).
- Each part script starts with a `# @params` … `# @end` block of plain `name = value` lines. The defaults are size 17, so a script runs on its own: `cat src/forma/lib/*.forma src/forma/parts/receptacle-wall.forma | npx forma-3d eval --strict -`.
- `src/lib/connector/part-params.ts` reads the size tables in `spec.ts` and writes each script's parameters. It refuses a parameter name the script does not declare.
- `src/lib/connector/geometry.mjs` picks the parts for a build, runs them and returns meshes and drawings.
- All parts of one half share a frame: Z = 0 is the mating plane and +Z points out of the mating face. The viewer turns the mating half about Y to mate it.

Size tables cite their sources at the top of `spec.ts`: MIL-DTL-38999K (Figs. 3 and 6) and the Glenair D38999/20, /24 and /26 sheets.

## License

Mil Circ Printer is released under the GNU GPL v3 or later, because it ships a modified Forma loader.

The kernel in `public/vendor/forma/forma.wasm` is the unmodified Forma 0.4.5 module from [forma-3d](https://github.com/wrong-nebula/forma) (GPL-3.0-or-later). `src/lib/connector/forma-engine.mjs` is a modified browser loader for that module and is under the same license. See `public/vendor/forma/LICENSE` and `public/vendor/forma/NOTICE`.

Meshes and sheets you export are data produced by running the program. They are not the Forma program.
