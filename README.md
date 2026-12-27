# CircuitLab 3D

Build and measure circuits on an interactive 830-socket breadboard. The app runs locally in a desktop browser with WebGL 2. With WebGL disabled the socket picker and electrical tools remain available.

## Start

Use Node.js 24. Run `npm ci` once after cloning, then start Vite.

```sh
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [CircuitLab 3D](http://127.0.0.1:5173/). Look for **Add Component**, **Project gallery** and **Oscilloscope**. On a narrow screen, open the Parts and Instruments drawers. Use the same browser profile, host and port to access local saves. Export JSON before switching origins or clearing browser data.

## First measurements

1. Open **Projects → New circuit** for a blank board. Search **Function generator**, choose it and click A12 or type A12 in the socket picker. Its return lands on A14.
2. Open **Oscilloscope** from the toolbar or click the 3D scope in Select mode. In Channel A choose FG1 under **Across component**. The default 1 kHz sine has a 1 ms period. Use **Off** to disconnect.
3. Close the scope, select FG1, change frequency or waveform and click **Apply parameters**. Amplitude is peak voltage. Duty is a fraction for square and pulse waves. The DC meter reads the offset.
4. For a guided measurement, open **Project gallery → RC charging**. Click a prediction to connect the suggested probes. At 100 ms a 100 µF capacitor charging through 1 kΩ reaches about 3.16 V on a 5 V step.

The [26 gallery projects](projects/) include network theorems, filters, resonance, rectifiers, amplifiers, a 555 oscillator and binary adders. Each opens an editable copy. Deselect the part to see its project guide. **Experiments** also offers five step-by-step V1 lessons.

## Workbench

- Right-drag to orbit horizontally or tilt. Left-drag also orbits in Select mode. Middle-drag pans. Scroll zooms. Use **Views** for front, side, rear, perspective or top. **Fit board** resets the view and **Focus selection** centers the selected part.
- Click to place the first pin. Press R to rotate, W for wire, Esc to cancel, Delete to remove, T for top and F for fit. Use arrow keys and Enter on the focused board. Connect supply leads and jumpers in two clicks.
- Columns A–E and F–J form separate five-hole strips. Each long rail splits in the middle. Wires connect at sockets only. Turn a part along a strip and its pins can be electrically shorted.
- Choose **Save** for browser storage. **Projects** includes Open, Save as, JSON import/export and **Insert subcircuit**. Insert a saved project at a column offset as independent, editable components and wires. Occupied sockets and offsets that change internal rail connectivity are rejected. Undo removes the copy as a group. Shared strips still connect.

## Parts and analysis

The [support matrix](docs/CATALOGUE.md) lists the 23 electrical models, pinouts, ranges and fidelity. The library includes RLC parts, trimmers, switches, supplies, generators, LEDs, rectifier and Zener diodes, NPN, PNP, NMOS, op-amp, comparator, 555 astable, four logic gates, D flip-flop and counter. Part numbers are search aliases for educational models.

- The multimeter reads DC voltage, series current and resistance of isolated resistor, trimmer and switch networks. Clear it to remove temporary connections.
- The two-channel scope samples simulated voltages or branch currents. Set time and vertical divisions, trigger channel, slope and level. Read extrema, RMS, period and the cursor. The logic analyzer thresholds the same sampled voltages. Reopening a trace starts from the component initial conditions.
- **AC sweep** applies unit excitation at the chosen source in a linear network. Use the logarithmic cursor for gain and phase. The −3 dB marker is relative to the first frequency.
- The [solver](docs/SOLVER_V2.md) uses modified nodal analysis and fixed-step backward Euler. Reduce the time scale to resolve narrow pulses. Nonlinear AC, adaptive timing, arbitrary SPICE decks, additional boards, transformers and seven-segment displays are unsupported. Large solves run synchronously. Physical clearance is approximate. ICs have reduced pinouts and implicit supplies.

## Custom components

Choose **Add Component → Create variant** on a supported part. Name it, set valid defaults, and on V2 modules choose pin labels and a compatible reusable GLB. The electrical roles stay fixed. A name or mesh cannot introduce new behavior. Variants are stored in this browser. Project JSON retains placed electrical values and wiring. Instrument connections, undo history and gallery instructions are temporary.

For NMOS, **Import a SPICE model card** accepts one numeric line such as `.MODEL MyFET NMOS (LEVEL=1 VTO=2 KP=0.001)`. Review the mapped values before saving. This [level-one parameter mapping](https://studies.ac.upc.es/FIB/DBVLSI/SPICE/spice_overview.html) assumes W/L = 1. Use plain SI numbers or scientific notation. Expressions, suffixes, additional fields, includes and programs are rejected.

## Development

See [V2 progress and evidence](docs/PROGRESS_V2.md), [adding a model](docs/CATALOGUE.md#extending-the-library), [Blender generation](docs/ASSETS_V2.md) and [adding a project](projects/README.md). The V1 checkpoint remains at `v1.0.0`.

```sh
npm run typecheck
npm run lint
npm test
npm run assets:check
npm run build
npm run browsers:install
npm run test:e2e
npm run test:visual
```

Install Playwright browsers once. Run browser suites sequentially. They start Vite on port 5174 by default. Set `PLAYWRIGHT_BASE_URL` to target a running preview. Use `npm run test:performance` separately on a hardware-accelerated host.
