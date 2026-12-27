# CircuitLab 3D

An interactive 3D electronics laboratory for building, exploring and simulating electronic circuits.

[Live Demo](https://circuitlab-3d-iota.vercel.app) · [Source Code](https://github.com/RupeshwarSah/CircuitLab_3D)

The 830-socket breadboard connects directly to a circuit solver running in your browser. Move a jumper, change a resistor or open a switch and the DC readings update immediately.

Students can use it to practise breadboard wiring, check hand calculations and compare a circuit's DC operating point, transient response and linear AC frequency response. Start with a blank board or open one of 26 editable experiments.

![LED starter circuit on the 3D breadboard with the meter reading 2.130 V](docs/screenshots/workbench.jpg)

[Install](#installation) · [Workbench guide](#how-to-use-circuitlab-3d) · [Build a voltage divider](#1-measure-a-voltage-divider) · [Measure an RC circuit](#2-watch-a-capacitor-charge) · [Laboratory projects](#laboratory-projects) · [Contribute](#contributing)

## Live Demo

[Open CircuitLab 3D in your browser](https://circuitlab-3d-iota.vercel.app). No installation or account is required. Use a desktop browser with WebGL 2 for the 3D workbench. Try toggling the switch in **LED starter**, or choose **Project gallery** to open a lab.

Circuits and custom variants are saved locally in your browser. They do not sync across devices, browser profiles or site addresses. Use **Projects → Export JSON** to back up a circuit before clearing site data, then **Import JSON** to reopen it elsewhere.

## Features and screenshots

| Task | In the running app |
| --- | --- |
| Search by part number, inspect pin layouts and save custom presets | [Component library](docs/screenshots/library.jpg) |
| Wire the board, measure voltage and insert an ammeter in series | [Working voltage divider](docs/screenshots/divider.jpg) |
| Compare capacitor voltage and branch current over time | [Dual-channel oscilloscope](docs/screenshots/charging.jpg) |
| Locate a filter's cutoff and inspect gain and phase | [AC sweep](docs/screenshots/filter.jpg) |

## Installation

Use Git, npm and Node.js 22.13 or later in the 22.x series, or Node.js 24 or newer. The release checks used Node.js 24.24.0. Use a desktop browser with WebGL 2 for the 3D view. The socket picker and meter also work without WebGL.

```sh
git clone https://github.com/RupeshwarSah/CircuitLab_3D.git
cd CircuitLab_3D
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). A fresh browser profile opens the **LED starter** circuit. Click its switch to see the current change. On smaller displays, open the **Parts** and **Instruments and inspector** drawers.

To test the production build, run these commands from the repository root in a second terminal.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). The two ports have separate browser storage. Use **Export JSON** to move a circuit between them. Stop either server with Ctrl+C.

The optimized 3D assets are included. Blender is only needed to regenerate or change the models.

## How to use CircuitLab 3D

### Start a circuit and navigate

Open the project name at the top left (the **Projects** menu) and choose **New circuit**. Save any work you want to keep first.

| Action | Mouse or keyboard |
| --- | --- |
| Orbit and tilt | Drag with the right button, or left-drag in **Select** mode |
| Pan and zoom | Middle-drag to pan. Scroll or press `+` / `-` to zoom |
| Change angle | **Views** → Perspective, Front, Side, Rear or Top. Press `T` for overhead |
| Reset or inspect | **Fit board** (`F`) or click the zoom percentage. **Focus selection** frames the selected part |
| Choose a socket | Click a hole or type its address in **Socket** and press Enter. On the focused board, use arrow keys and Enter |
| Edit | `W` for wire, `R` for a quarter turn, Delete or Backspace to remove, Esc to cancel |
| Undo, redo, save | Ctrl+Z, Ctrl+Shift+Z, Ctrl+S. Use ⌘ on macOS |
| Show help | `?` outside a text field or dialog |

### Read the breadboard

At each numbered column from 1 to 63, **A–E** share one contact strip and **F–J** share another. For example, A14 and B14 are connected. F14 is across the centre gap and needs a jumper to reach them. Placing both ends of a resistor on one strip bypasses it.

Each of the four long power rails splits between holes 25 and 26. The smaller gaps between groups of five are visual. Use addresses such as `top.plus.1` in **Socket**. A rail gets its voltage from the source you connect to it.

### Find, place and wire parts

1. Click **Add Component**. Filter by category or search for a name or part number such as `1N4007`. Check the terminal order, supported analyses and parameter ranges.
2. Choose **Add to board** and click the socket for pin 1. The remaining pins follow the footprint. Pick the part again for another instance. The **Components** sidebar also offers direct placement.
3. Choose **Select** and click a part. Use **Move** and choose its new location, **Rotate** for a fixed footprint, or **Delete**. Check the resulting pin addresses in **Inspector**.
4. Choose **Wire**, then click two free sockets. Wire mode stays active until cancelled. Crossing wires only connect through their endpoints. Select a wire to change its colour.
5. Edit the selected part in **Inspector**. For a resistor or battery, choose a preset or enter a value and click the check mark. For a capacitor, generator or other configurable module, check the units and click **Apply parameters**. Click a switch in Select mode to toggle it.

![Add Component window showing the capacitor's terminals, units and parameter limits](docs/screenshots/library.jpg)

### Power and measure a circuit

- **DC supply** — Choose **Battery**, then place the positive and negative leads in that order. It defaults to 5 V. Connect signal returns to the same reference when comparing voltages.
- **DC readings** — Check **Live readings**, the selected part and the status bar. If the app reports a short or floating node, check the contact strips and the return path before trusting a reading.
- **Voltage** — Choose **V** on the multimeter. Select **Red** and choose the test socket, then **Black** and the reference socket. The reading is red minus black.
- **Current** — Select a component, choose **A** and click **Insert in series**. Use **Remove meter** afterwards. For manual probing, first open the branch and connect the probes across the gap. Placing the current probe directly across a source shorts it in the simulation.
- **Resistance** — Disconnect the supply and isolate a network of resistors, potentiometers and switches. Choose **Ω** and place the probes across the network. **Clear** removes the probes.

### Generate and inspect signals

1. On a new board, place a **Function generator** at A12. Its return lands at A14. The default is a 1 kHz sine at 1 V peak. For a load, connect its two ends to the same two strips.
2. Open **Oscilloscope** in the toolbar or click the 3D scope in Select mode. Under **Channel A → Across component**, choose **FG1**. The measured period should be **1 ms**. Close the panel, change the generator to 2000 Hz, apply and reopen it to see **500 µs**. **Off** disconnects a channel.
3. Choose sine, square, triangle or pulse in the generator's Inspector. Set amplitude, frequency and offset. Duty cycle is a fraction for square and pulse waves. **AC voltage source** supplies a sine wave. The DC solver uses the source offset.
4. To compare signals, connect channel B as well. **Across component** uses the first and last pins. For an IC output, set the **+** socket and **−** reference explicitly. For current, choose **Probe → I ·** followed by the component ID.
5. Set **Time / div**, each channel's vertical scale and, for repeating signals, trigger channel, slope and level. Drag the cursor to read samples. The scope shows extrema and RMS. Period needs two rising midpoint crossings in view.

**Logic analyzer** converts the simulated voltages to bits using an adjustable threshold. **AC sweep** plots gain and phase for a linear circuit. Choose the output sockets, **Drive source** and frequency range. The sweep applies 1 V to the chosen source and sets the others to zero. The −3 dB marker is relative to the starting frequency.

### Save, reuse and share

- **Save** names a new circuit or updates the current save. **Projects → Save as** creates a copy. **Open project** lists local saves with rename and delete controls. If prompted after a reload, choose **Resume draft** to recover recent edits.
- Saves live in this browser profile at this host and port. **Export JSON** creates a portable backup. Use **Import JSON**, then **Save**, to keep a local copy. Reconnect instruments after opening a project. Undo history and gallery instructions are temporary.
- **Insert subcircuit** copies a saved project into the current circuit at a whole-column offset. The parts remain independently editable. Shared strips still connect. The editor rejects occupied sockets and offsets that change internal rail connections.
- To reuse a part, open **Add Component**, choose a model and click **Create variant**. Name it, set defaults and choose **Save variant**. Find it under **My components**. Where offered, customize pin labels and select a compatible built-in mesh. Pin functions stay fixed. The variant library is local to the browser.

## Example circuits

Both examples start with **Projects → New circuit** and the default horizontal orientation. Use the **Socket** field at the bottom right to enter each address exactly. For fixed parts, enter only the first socket.

### 1. Measure a voltage divider

Use two 1 kΩ resistors, a 5 V battery and one wire. The two resistors share the strip at column 14.

| Choose | Enter in order | Result |
| --- | --- | --- |
| Resistor | A10 | R1 spans A10–A14 |
| Resistor again | B14 | R2 spans B14–B18 |
| Battery | C10, C22 | Positive at C10, negative at C22 |
| Wire | D18, D22 | Returns R2 to the negative lead |

1. Choose **V** and put red at E14 and black at E22. The midpoint voltage is `5 V × R2 / (R1 + R2) = 2.5 V`. The meter displayed **+2.500 V**.
2. Choose **Select**, select R1 at A10, then choose **A → Insert in series**. The current is `5 V / 2000 Ω = 2.5 mA`. The meter displayed **+2.500 mA**.
3. Click **Remove meter**. Try changing R2 to 10 kΩ and predict the new midpoint voltage before reconnecting the voltage probes.

![Two 1 kΩ resistors and the return jumper, with the meter connected from E14 to E22](docs/screenshots/divider.jpg)

### 2. Watch a capacitor charge

Use a 1 kΩ resistor, a 100 µF capacitor initially at 0 V and a 5 V battery. This circuit uses the contact strips directly, so no jumpers are needed.

1. Place **Resistor** at A10. Place **Capacitor** at B14 so its second pin lands at B15.
2. In **Inspector**, enter `0.0001` F for capacitance, leave the initial voltage at zero and choose **Apply parameters**. Connect **Battery** to C10 (+) and C15 (−).
3. Open **Oscilloscope**. On channel A choose **Across component → C1** and set **V / div** to 2. On channel B choose **Probe → I · R1** and set **A / div** to `0.002`.
4. Set **Time / div** to **20 ms**, leave the trigger on **Free** and put the cursor halfway across the trace at 100 ms.

The time constant is `τ = RC = 1000 × 0.0001 = 0.1 s`. The capacitor voltage follows `Vc(t) = 5(1 − exp(−t/τ))`. At one time constant, the predicted voltage is 3.1606 V and the current is 1.8394 mA. The scope displayed **3.1597 V** and **1.8403 mA**. The small difference comes from the fixed integration step. The DC meter shows the settled voltage of 5 V.

![Simulated capacitor voltage rising and resistor current falling, sampled at 100 ms](docs/screenshots/charging.jpg)

**Try a frequency sweep.** Close the scope, select C1 at B14 and change its capacitance to `0.000001` F (1 µF). Apply, reopen the scope and choose **AC sweep**. Measure across C1 with V1 as the drive source, from 1 to 100000 Hz. The low-pass corner is `1 / (2πRC) ≈ 159.15 Hz`. The measured marker was **159.15 Hz**. The nearby cursor sample at 158.49 Hz reads −2.9921 dB and −44.88°.

![AC sweep of the RC low-pass circuit showing gain, phase and the cutoff marker](docs/screenshots/filter.jpg)

## Laboratory projects

Open **Project gallery**, filter by course and choose **Open project**. The preview lists predictions. To take a measurement, deselect any selected part and click a prediction in the project guide to connect the probes. Save your edited copy under a new name.

| Course | Examples |
| --- | --- |
| Basic electronics (3) | Ohm's law, voltage divider, potentiometer |
| Network theory (4) | Kirchhoff's laws, Wheatstone bridge, superposition, Thévenin and Norton equivalents |
| Analog electronics (10) | RC charging and discharging, RL response, rectifiers, Zener regulation, amplifiers, comparator, 555 oscillator |
| Digital electronics (5) | Gate truth tables, half and full adders, D flip-flop, counter |
| Signals and systems (4) | Sine wave, low-pass and high-pass filters, RLC resonance |

Each experiment in [projects/](projects/) has a portable `circuit.json` and a `guide.json` with objectives, wiring instructions, calculations and checked readings. Import the circuit file directly or use the gallery to include the guide. **Experiments** also offers five step-by-step lessons covering board contacts, resistor networks, dividers, switched current and LED troubleshooting.

## Supported components and instruments

The catalogue has **23 electrical models** plus the wire tool. Part numbers are search aliases. Use the pin order shown in the app. The [support matrix](docs/CATALOGUE.md) lists parameters, ranges, pin assignments and equations.

| Model fidelity | Parts | Analysis |
| --- | --- | --- |
| Full ideal elements | Resistor, inductor, latching switch, adjustable DC supply, AC voltage source, function generator | DC, transient, linear AC |
| Simplified passives | Potentiometer, capacitor with one shared ceramic/electrolytic model | DC, transient, linear AC |
| Simplified semiconductors | Red LED, rectifier diode, Zener diode | DC, transient |
| Simplified logic | AND, OR, XOR, NOT, rising-edge D flip-flop, divide-by-2N counter | DC and transient. Use transient for clocking |
| Experimental | NPN, PNP, N-channel MOSFET, op-amp, comparator, 555 astable | DC and transient. Use transient for oscillation |

The bench provides a digital multimeter, two-channel oscilloscope, two-channel logic analyzer and a gain/phase sweep. Probes use the simulated circuit. Each scope acquisition restarts from the configured initial conditions and excludes temporary multimeter connections.

## Technology and project structure

React 19 and strict TypeScript drive the interface. Three.js, React Three Fiber and Drei render the lab. Zustand handles state, IndexedDB stores projects and Zod validates imported data. The [TypeScript solver](docs/SOLVER_V2.md) uses modified nodal analysis, fixed-step backward Euler integration and a linear frequency-domain solver. Vite builds the app. Blender Python scripts and glTF Transform produce the GLBs.

```text
src/
  board/ model/           Socket groups and circuit data
  registry/               Component definitions, footprints and parameters
  sim/                    Topology, DC, transient, AC and meter calculations
  scene/ interaction/     3D workbench, assets and picking
  ui/ instruments/        Catalogue, inspector, meter and signal displays
  projects/ storage/      Project actions, persistence and JSON files
  gallery/ lessons/       Project guides and guided experiments
assets/                   Blender helpers and model metadata
tools/assets/             Original asset optimization and checks
tools/blender/            Component generation, optimization and alignment checks
public/models/ public/v2/ Optimized runtime GLBs
projects/                 Saved circuits, guides and verification evidence
tests/                    Browser, accessibility, visual and performance suites
docs/                     Model references, screenshots and engineering notes
```

### Adding new components

For a numeric NMOS preset, select **N-channel MOSFET → Import a SPICE model card** in the catalogue. Paste one line, choose **Review parameters** and check the values before saving the variant.

```spice
.MODEL MyFET NMOS (LEVEL=1 VTO=2 KP=0.001)
```

Only numeric LEVEL=1, VTO and KP are accepted, with W/L assumed to be 1. Use SI values or scientific notation. Expressions, suffixes, other model types, includes and complete netlists are unsupported.

For a new electrical model, follow the [component contribution guide](docs/CATALOGUE.md#extending-the-library).

1. Add a stable model key in [contracts.ts](src/registry/contracts.ts). Define the name, aliases, ordered pin keys and offsets, ranges, defaults and supported modes in the [registry](src/registry/index.ts).
2. Map terminals in [topology](src/sim/topology/) and implement the equations, initial conditions and diagnostics in the [solver](src/sim/advanced/engine.ts). Keep these calculations independent of the UI.
3. Follow the [Blender workflow](docs/ASSETS_V2.md). Place the first terminal at the origin and match the GLB's pin markers to the 2.54 mm socket pitch. Generate and optimize the asset and check alignment in all four rotations.
4. Add a circuit with an independently calculated result. Test placement, editing, measurements, invalid inputs and save/reload. Update the support matrix. Changing a name or importing numeric defaults cannot add a new device law.

## Testing

Install the project dependencies first. Run the browser suites sequentially. By default Playwright starts Vite on port 5174. Set `PLAYWRIGHT_BASE_URL` to test an existing local preview instead.

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Core and full TypeScript configurations |
| `npm run lint` | ESLint, React hooks and electrical module boundaries |
| `npm test` | Vitest unit and integration tests, including circuit calculations, registry, asset alignment, UI, storage and project predictions |
| `npm run assets:check` | Original seven GLBs and their asset contract |
| `npm run build` | Type checks and production bundling into `dist/` |
| `npm run browsers:install` | Installs the Playwright Chromium shell and Firefox locally before browser tests |
| `npm run test:e2e` | Chromium and Firefox workflows, keyboard accessibility and error recovery |
| `npm run test:visual` | Chromium camera, picking, wiring and layout checks |
| `npm run test:performance` | Separate hardware-accelerated browser benchmarks |

The [release checks](docs/PROGRESS_V2.md#publication-checks) passed type checking, lint, the production build, 391 Vitest tests, 62 Chromium and Firefox workflow tests, five visual and rendering checks and three hardware performance tests. The [divider](tests/e2e/circuits.spec.ts) and [signal tests](tests/e2e/signal.spec.ts) exercise the tutorial circuits.

## Known limitations

- The workspace has one board. The editor checks occupied sockets, but bodies and cables may overlap.
- Large circuits can pause the interface. The dense solver runs on the browser's main thread. Short pulses and sharp resonances can be missed or damped. Reduce the time per division and compare results.
- The AC sweep supports linear networks only. Nonlinear feedback can fail to converge. A 555 oscillator can correctly report no stable DC solution.
- ICs have reduced pinouts and implicit supplies. The flip-flop and counter start low on each acquisition. Logic simulation omits propagation delays. The analyzer has no protocol decoder.
- These are teaching models. They omit effects such as heating, component tolerances and capacitor leakage. The app has no general SPICE engine, arbitrary mesh import, microcontroller execution or live collaboration.

## Roadmap

- Add coupled inductors, momentary switches and display drivers with checked example circuits.
- Improve nonlinear convergence and transient time stepping. Move longer calculations off the UI thread.
- Extend the validated model importer and add more analog and digital lab exercises.
- Support larger workspaces and multiple interconnected boards.

## Contributing

Use [GitHub Issues](https://github.com/RupeshwarSah/CircuitLab_3D/issues) to report a bug or propose a component. For bugs, include the browser, reproduction steps, expected and observed readings, and a minimal exported circuit with private details removed. For a component, include a public datasheet, proposed pin order, model assumptions and a test circuit.

For code changes, fork the repository, work on a branch and open a focused pull request. Include an analytical comparison for solver changes and a browser check for visible changes. To contribute an experiment, follow the [project format and verification instructions](projects/README.md) and include the circuit, guide and measured results.

## License

CircuitLab 3D is released under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.
