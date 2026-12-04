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
- Coupling thread is a right-hand helix at the Series III 0.300 in lead. The solid uses one lead so the boolean stays manifold. Full mate is about one turn. Master key is at 12 o'clock.
- Straight clamp follows the AS85049/38 envelope (knurled coupling, two saddles, open window, two screws). Elbows and the shrink boot are envelope models and are not tied to a slash number.
- Default print clearance is 0.18 mm.

Drawing sheets are Forma's front, right, top, and isometric export of the same compile as the mesh. Forma labels that sheet in meters; the page rewrites the units to millimeters. A few envelopes are checked against the size table: coupling-nut OD, wall flange, straight-clamp OD and length, and jam-nut hex.

## License

Mil Circ Printer is released under the GNU GPL v3 or later, because it ships a modified Forma loader.

The kernel in `public/vendor/forma/forma.wasm` is the unmodified Forma 0.4.5 module from [forma-3d](https://github.com/wrong-nebula/forma) (GPL-3.0-or-later). `src/lib/connector/forma-engine.mjs` is a modified browser loader for that module and is under the same license. See `public/vendor/forma/LICENSE` and `public/vendor/forma/NOTICE`.

Meshes and sheets you export are data produced by running the program. They are not the Forma program.
