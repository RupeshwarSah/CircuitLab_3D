# CircuitLab 3D V1

CircuitLab 3D is a browser-based electronics workbench for building, measuring and
troubleshooting steady-state DC circuits.

![LED starter circuit with a live voltmeter reading](docs/workbench.png)

## What's included

| Area | V1 capabilities |
| --- | --- |
| Workbench | One 830-socket breadboard, split power rails, connected-strip highlights and placement previews |
| Components | Adjustable resistors, red LEDs, ideal DC batteries with editable voltage, SPST switches and colored jumper wires |
| Instrument | Digital multimeter with movable probes, automatic unit scaling, signed DC voltage and current, and resistance |
| Guided experiments | Breadboard basics, resistor networks, voltage divider, switched current and LED troubleshooting |
| Projects | Local saves, draft recovery, validated JSON import and export |

React 19, strict TypeScript and Vite power the interface. Zustand manages editor state.
Three.js, React Three Fiber and Drei render seven Blender models alongside procedural
sockets and wires. A separate TypeScript solver handles electrical analysis. Projects use
IndexedDB through `idb` and Zod validation.

## Run locally

Use Node.js 24, npm and a desktop browser with hardware-accelerated WebGL 2.
From the project root, run the following commands on a fresh checkout.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173. Models and fonts are
bundled locally. Running the app requires no backend or Blender installation.

Run `npm run build` and `npm run preview` for a production preview. Serve `dist/` at
the site root. Projects belong to one browser profile and origin, including its port.
Export JSON before changing browsers, switching ports or clearing site data.

## Use the workbench

The **LED starter** opens with two lit LEDs. Click the switch to open it. The meter
drops from +2.130 V to 0 V. Undo to restore the circuit. Use **Live readings** to
inspect a component without toggling it.

- Open the project name and choose **New circuit**. Pick a part, then click a socket
  or type its ID in **Socket** and press Enter. Choose both endpoints for a wire or
  battery, positive lead first for a battery.
- At each numbered position, A–E and F–J are separate strips. Each rail splits after
  25 holes. A socket accepts one pin or wire end. Probes can touch occupied sockets.
- Select a part to change its value, move, rotate or remove it. Use **Set bend** to
  route a wire. Crossings and bends make no electrical connection.
- Open **Experiments** for guided starters, hints and live checks. **Save** creates
  or updates a named project. The project menu supports opening, renaming, deleting,
  importing and exporting. Resume a newer draft on reload.

| Input | Action |
| --- | --- |
| Left click, tap or Enter | Select or place |
| Arrow keys with board focused | Navigate sockets |
| Right drag, middle drag, wheel | Orbit, pan, zoom toward pointer |
| T, F | Top view, fit board |
| W, R | Wire tool, rotate 90° |
| Escape | Cancel unfinished placement |
| Delete or Backspace | Remove selection |
| Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z | Undo, redo |
| Ctrl/Cmd + S, ? | Save, open guide |

### Measure a voltage divider

1. On an empty board place default 1 kΩ resistors at **A10** and **B14**.
   Their other pins land at A14 and B18.
2. Connect a 5 V battery from **C10** to **C22**. Wire **D18** to **D22**.
3. In voltage mode place red at **E14** and black at **E22**. Expect **+2.500 V**.
   Swap the leads to reverse the sign.
4. Select the first resistor, choose DC current and **Insert in series**. Expect
   **+2.500 mA**. Clear the meter to remove the temporary connection.

## Simulation and limits

- Modified nodal analysis solves DC networks, including bridges and multiple supplies.
  Each isolated circuit has its own reference. The solver flags shorted or conflicting
  supplies and withholds undefined readings. Ideal wires and closed switches merge
  nodes, so individual currents through them are unavailable.
- Current mode inserts a temporary 0 V source. For manual measurement, open a branch
  and bridge the gap with the probes. Resistance mode uses a 1 mA test current.
  Disconnect batteries and LEDs first. OL means an open path.
- The default LED has a 2 V threshold, 10 Ω forward resistance and 1 GΩ off resistance.
  Above 20 mA the lab warns of overload. V1 omits thermal damage, reverse breakdown,
  AC analysis, transients and digital logic.
- Camera movement is bounded around the bench. Software rendering can be slow.
  Without WebGL 2, the socket picker and meter remain available.
- Saves include the circuit and lesson progress. Camera, probes and undo history are
  temporary. Readings are recalculated on load.

## Verification

The V1 checkpoint passed strict TypeScript, ESLint, the production build and validation
of all seven GLBs. All 236 Vitest tests, 42 Chromium and Firefox workflows and four
visual checks passed. The three hardware performance checks also passed. See the
[verification log](docs/PROGRESS.md) for timing variation and hardware details.

```sh
npm run typecheck
npm run lint
npm test
npm run assets:check
npm run build
npm run browsers:install
npm run test:e2e
npm run test:visual
npm run test:performance
```

Install Playwright browsers once. Run browser suites sequentially. They use port 5174
by default. Set `PLAYWRIGHT_BASE_URL` to test a running production preview.

## Rebuild the models

Asset authors need Blender 5.0.1 and the Playwright Chromium installation.
The Python scripts write intermediate files to `.cache/assets/raw/`. Optimization
publishes the models and manifest in `public/models/`.

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/blender/build.py
npm run assets:optimize
npm run assets:check
npm run assets:compare
```

See the [V1 architecture](docs/PLAN.md) and [shared contracts](src/contracts.ts).
