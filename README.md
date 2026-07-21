# Trust Relief Mill

A local, deterministic route-composition instrument that turns fictional relay circuits into printable relief geometry. Height encodes latency. Band width encodes trust. No live network data leaves or enters the browser.

## systems

- Three.js milling bed with seven directly selectable relay clamps, extruded trust/latency routes, and allocation-free carrier animation
- four machine-native geometry controls with deterministic localStorage recipes and keyboard relay bank
- production exports: ASCII STL, clean SVG plan, renderer PNG, and JSON recipe

## run

```bash
npm install
npm run dev
```

## verify

```bash
npm run build
npm run preview
npm run qa
```

The QA suite checks exact 1600×900 and 375×812 viewports, console errors, touch targets, keyboard behavior, state persistence, geometry mutation, and file signatures/content for all four exports.

## controls

- **index drum** changes deterministic circuit topology
- **relief lift** scales latency height
- **trust press** changes route-band width
- **route comb** changes active route count
- tap a yellow 3D relay clamp or use the numbered keyboard-accessible bank to isolate circuits
