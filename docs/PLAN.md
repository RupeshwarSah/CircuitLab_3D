# CircuitLab 3D — approved architecture and implementation plan

Approved 2026-12-26. This document defines the release target. [Progress](PROGRESS.md)
records actual assignments, checks and blockers. [Research](RESEARCH.md) gives the design rationale.
All phases are authorized. The 2026-12-26 revision adopts a hybrid Blender and Three.js
workflow. See the progress log for implementation results and measured limits.

## Product

Build a desktop-first browser laboratory where beginners, students and hobbyists assemble
circuits, take measurements and learn through experiments. Offer an open workbench and
optional guided lessons. Projects stay local, without accounts or a backend.

The first release covers steady-state DC and an educational LED model. Defer AC, transients,
advanced semiconductor models, microcontrollers and multiplayer collaboration.

## Architecture

| Layer | Tools and responsibility |
| --- | --- |
| Application | React 19, strict TypeScript, Vite, CSS Modules, design tokens and Lucide React icons |
| State | Zustand subscriptions over validated editor commands, document snapshots and history |
| Asset production | Blender and Python (`bpy`) for detailed models and materials, delivered as optimized glTF 2.0 binaries |
| 3D runtime | Three.js, React Three Fiber 9 and Drei for GLB loading, procedural geometry, interaction, rendering and camera controls |
| Electrical core | Pure TypeScript topology, modified nodal analysis, LED iteration and measurement |
| Persistence | Zod validation, IndexedDB via idb, versioned JSON import and export |
| Verification | TypeScript, ESLint, Vitest, React Testing Library and Playwright |

Use npm with a committed lockfile. Follow the [renderer compatibility guide](https://r3f.docs.pmnd.rs/getting-started/installation)
and [on-demand rendering guidance](https://r3f.docs.pmnd.rs/advanced/scaling-performance).

```text
Toolbar, inspector, lessons and viewport interactions
                        ↓
              Validated editor command
                        ↓
             Versioned circuit document
               ↙         ↓          ↘
     3D scene       Netlist       Local project
                        ↓
                  DC solution
                        ↓
       Meter, diagnostics, LED glow and lessons
```

- Use one immutable, versioned `CircuitDocument` as the source of truth. Store board layout ID,
  typed `Component` values, rotations, pin assignments and `Wire` endpoint IDs. Keep bends
  separate from endpoints. Use SI electrical units and board-local millimeters.
- Derive socket geometry and connectivity from one `BoardLayout`. Reference holes by stable ID
  through scene rebuilds. Never infer connections from mesh coordinates or wire crossings.
- Validate full `EditorCommand` changes and imported documents against the same rules.
  Commit a finished gesture as one undoable change. Invalid edits leave history intact.
  New edits clear redo. Keep the camera, selection, previews and probes outside saved topology.
- Expose pure `BuildNetlist`, `SolveCircuit` and `Measure` function contracts. Keep the
  model, layout and simulation independent of UI, browser APIs and rendering. Enforce the
  boundary through automated checks. `Netlist` describes electrical islands and oriented
  branches. `SimulationResult` reports voltages, currents, power and diagnostics by island.
- Assign a fresh solve ID to electrical edits, electrical undo/redo and loads. A visual
  bend edit or camera change only redraws. Match measurements to both the solve ID and
  `MeterState`. Clear invalid readings and discard outdated responses. Start synchronously.
  Move solving to a worker only if profiling shows interaction delays.
- `ExperimentDefinition` owns starter circuits, objectives and validation conditions.
  `SaveFile` stores versioned project data. Recompute all derived readings after load.

## Hybrid 3D asset workflow

Blender supplies visual detail offline. The browser owns placement, interaction and live
state. The asset pipeline feeds only the 3D scene. Keep the Phase 0 TypeScript contracts,
electrical core, saved document format and npm build independent of Blender.

### Division of work

| Asset | Blender Python output | Procedural Three.js and R3F behavior |
| --- | --- | --- |
| Workbench and equipment | Mat and bench surfaces, lamp, instrument housings, trim and equipment details | Camera, lighting, shadows, responsive framing and layout |
| Breadboard | Optional molded outer shell and fasteners | Generate the board surface, trench, 830 instanced sockets, labels, rail splits, pick targets and highlights from `BoardLayout` |
| Resistor, LED and switch | Beveled bodies, metal legs, LED lens and cathode flat, lever with a movable pivot | Placement and rotation, value bands, LED emission from current, switch pose and hit areas |
| Battery | Casing, terminals and polarity markings | Off-board placement and flexible red and black leads to assigned holes |
| Multimeter and probes | Protective case, jacks, dial, buttons, display recess, probe handles and tips | Dial state, live digits, probe targeting, flexible leads and accessible instrument controls |
| Wiring and editing | No fixed wire meshes | Insulated paths, bends, exposed ends, preview geometry, snapping and selection |

### Authoring and delivery

1. Pin the tested Blender release and Python generation settings with the source recipes.
   Run a clean, seeded build in background mode. The planned entry point is
   `blender --background --factory-startup --python-exit-code 1 --python assets/blender/build.py`.
   Keep editable sources, textures and optional curated `.blend` files outside the web bundle.
   Ubuntu installation is authorized when needed. Use system permissions only for that setup.
2. Export one reusable model per part type, instrument assembly or environment section into
   `.cache/assets/raw/`. Use the [Blender glTF exporter](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)
   with `bpy.ops.export_scene.gltf`, GLB format and Y-up conversion. Apply mesh scale, check
   normals and UVs, preserve movable children and named empties, and exclude lights and cameras.
3. Use glTF metallic-roughness materials from Principled BSDF. Prefer scalar colors and
   shared textures. Use sRGB base color and emissive maps, linear normal maps and linear
   occlusion/roughness/metallic channels in R/G/B. Use 512 px maps for small details,
   up to 1024 px for the instrument and 2048 px for the environment. Bake fine surface
   detail only. Keep lighting, digits, warnings and electrical state dynamic.
4. Remove unused geometry and materials, weld compatible vertices, simplify hidden detail
   and batch static surfaces. Preserve seams, polarity cues, anchor names, control pivots
   and live material slots. Validate the optimized result with the Khronos glTF Validator.
   Require zero errors and review warnings. Compare dimensions, anchors and fixed-camera
   renders before and after optimization.
5. Publish reviewed, self-contained GLBs and a versioned manifest in `public/models/`.
   Record the asset key, content-hashed URL, source version, required nodes and materials,
   bounds, measured bytes and triangles. Keep only visual metadata here. Commit delivery
   files so a normal Vite build needs neither Python nor Blender. Start with core glTF 2.0
   and embedded PNG/JPEG textures. Add compression extensions only after measuring a benefit
   and testing the matching local decoders. No runtime CDN is required.

### Coordinates and interactive bindings

- Follow [glTF units and axes](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units).
  Export in meters, Y up. The scene uses millimeters. Scale each imported root by 1,000
  exactly once. Map a board point to `(xMm, heightMm, yMm)` in board-local Three.js space.
  Apply clockwise board rotations as negative Y rotations about the first pin.
- At zero rotation, put the first anchor at the board surface and the second along +X.
  Use `pin_a` and `pin_b` at 10.16 mm spacing for resistors and 5.08 mm for switches.
  Use `pin_anode` and `pin_cathode` at 2.54 mm for LEDs. Require both contacts to land
  within 0.05 mm of the assigned holes at 0°, 90°, 180° and 270° after optimization.
- Keep `pin_positive` and `pin_negative` on the battery for lead routing. Use
  `led_lens`, `switch_lever`, `dial_pivot`, `display`, `jack_red`, `jack_black` and
  `probe_tip` as applicable. Preserve individual dial and lever pivots. Bind component
  IDs to scene instances outside the GLB. Visual anchors never establish connectivity.
- In R3F, load local URLs with [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html).
  Handle rejected loads before React receives the model so missing files can fall back
  without uncaught browser errors. Cache by versioned URL, instance repeated rigid parts and share
  immutable geometry and textures. Isolate mutable materials and movable nodes per instance.
  Release instance resources on removal and shared resources only after their last user.
- Render the board immediately. Load the meter and decorative props on demand. A missing,
  malformed or incompatible model gets a simple procedural substitute with the same footprint,
  polarity and pick targets. Redraw when loading finishes. Loading, replacing or losing an
  asset must leave `CircuitDocument`, undo history, `SolveId`, probes and readings unchanged.

### Performance and acceptance

These are initial delivery limits to verify during implementation. Count triangles after
export, bytes per unique GLB and draw calls for the main color pass before shadow passes.

| Delivery unit | Triangles | GLB bytes | Draw calls |
| --- | ---: | ---: | ---: |
| One small component | 3,000 | 150 KiB | 4 |
| Meter including two probes | 15,000 | 750 KiB | 12 |
| Environment and equipment excluding the meter | 60,000 | 3 MiB | 25 |
| Populated scene including procedural geometry | 250,000 | 8 MiB of unique GLBs | 150 |

Benchmark the 830-socket board with 30 parts, 20 wires, the meter and environment at
1280×720, device pixel ratio 1, on recorded reference hardware. Warm up, then measure five
10-second orbit and wiring runs. Target 60 FPS and require p95 frame time at most 33.3 ms.
Report shadow-pass overhead separately. Require zero idle frames for two seconds after
settling and no sustained geometry or texture growth over 20 load-and-clear cycles.

Before scaling up production, take one scripted resistor through export, optimization,
loading and all four rotations. Compare the finished model with its fallback. Verify picking
after instance reordering, independent state on two LEDs, and correct dial and probe motion.
With the solver available, repeat the divider test with valid, missing and malformed GLBs.
The same hole IDs must produce identical netlists, diagnostics and readings in every case.

## Features and release criteria

### 1. Workbench and breadboard

Use a charcoal antistatic mat with a subtle grid, brushed metal, warm task lighting, soft
contact shadows and restrained reflections. Combine the Blender workbench with an ivory
board, recessed procedural sockets and high-contrast labels in one demand-rendered canvas.

Use 63 numbered positions with 10 terminals each, A–E and F–J, at 2.54 mm pitch.
Add four 50-hole rails, each split into two segments of 25 holes. The board has 830 sockets
and 134 independent conductive groups. Polarity markings supply no voltage.

Accept when the full board fits on initial load, labels remain legible at editing zoom,
materials are distinguishable and there is no persistent clipping or flicker. All 830 sockets
must be addressable. Highlight the exact conductive group on hover. A1–E1 connect, E1 and
F1 remain separate, and split rails connect only when bridged. Removing a jumper must split
the nets again. Selection must survive camera changes, resize and instance reordering.
Show a clear message when WebGL 2 is unavailable.

### 2. Components and editing

| Part | Required behavior |
| --- | --- |
| Resistor | Four-pitch axial model, finite positive resistance, presets, editable value and matching color bands |
| LED | Adjacent pins, anode and cathode cues, translucent lens and current-driven glow |
| Battery | Ideal DC source beside the board with editable voltage, presets and separate red and black leads |
| Switch | Two-pitch SPST toggle that visibly opens or closes the connection |
| Wire | Ideal connection with selectable insulation color, rounded routing and exposed tips |

Support select, place, move, wire and probe modes. Show translucent previews, the targeted
strip and a reason for each rejection. Use raycasting for selection and board-plane picking
for placement. Snap within 1.2 mm of a socket. Never redirect an occupied target. Validate
every pin after each move or rotation.

| Input | Action |
| --- | --- |
| Left click or Enter | Select or confirm |
| Two socket clicks or taps | Connect a wire |
| R | Rotate 90° around the anchor pin |
| Delete or Backspace | Remove selection |
| Escape, lost capture or pointer cancellation | Discard unfinished gesture |
| Ctrl/Cmd + Z and Ctrl/Cmd + Shift + Z | Undo and redo |
| Right drag, middle drag and wheel | Orbit, pan and zoom |
| F and T | Fit board and top-down view |

Accept when all parts can be added, selected, moved and removed. Board-mounted parts must
align after rotation. Reject gaps, occupied sockets, partial placements and invalid values
atomically. Undo/redo must restore geometry and readings. Cancelled actions and camera
gestures must leave history unchanged. Crossed wires stay separate and rerouting bends
preserves readings. Support keyboard and single-pointer alternatives to dragging.

### 3. Electrical engine and LED model

1. Rebuild connectivity from contacts, ideal wires and closed switches after topology edits.
   Open switches carry zero current. Merged ideal connections have no individual current reading.
2. Partition independent circuits and choose a deterministic reference for each, preferring
   a battery negative terminal. Cross-island voltage is undefined.
3. Detect shorted voltage sources and contradictory source loops. For consistent redundant
   loops solve independent constraints and mark indeterminate source currents explicitly.
4. Assemble modified nodal equations from conductances and ideal voltage constraints.
   Begin with a dense solver using partial pivoting. Derive signed branch currents and power.
5. Check residuals, current conservation and power balance. Report singular or unreliable
   results only for the affected circuit and clear stale readings.

After linear reference tests pass, add a red LED model with a 2 V threshold, 10 Ω forward
dynamic resistance and 1 GΩ off-state leakage resistance. Iterate conduction states until
consistent. Detect repeated states and stop after 32 iterations. Drive brightness from
forward current and warn above 20 mA. Defer temperature, permanent damage and breakdown.

Accept when the analytical suite below passes, open and reversed paths behave correctly,
faults leave independent circuits usable, and nonconvergence produces a diagnostic with no
stale readings or glow.

### 4. Virtual multimeter

Provide a dockable digital instrument with labeled red and black probes, signed readings,
autoranging units and stable probe targets. Keep temporary measurement connections outside
the saved document.

| Mode | Behavior and acceptance |
| --- | --- |
| DC voltage | Read red minus black. Reversal negates the result. Reject unrelated references. |
| Resistance | Inject a virtual 1 mA in a disconnected passive resistor network. Show 0 Ω for the same net and OL for an open path. Explain when a connected battery or LED must be disconnected. |
| DC current | Insert a temporary ideal 0 V source in series, manually across an opened branch or via guided pin insertion. Reject supply shorts, bypassed probes and indeterminate readings. Restore the original connection when removed. |

Clear old digits on invalid or incomplete measurements. Camera movement must preserve probe
positions. Verify all modes with the reference fixtures.

### 5. Guided experiments

Each lesson includes an objective, starter circuit, steps, progressive hints, live checks,
completion feedback and reset controls.

| Experiment | Acceptance |
| --- | --- |
| Breadboard basics | Measure 0 Ω within a strip, OL across the trench, then continuity after bridging |
| Resistor networks | Measure 2 kΩ in series and 500 Ω in parallel with two 1 kΩ resistors |
| Voltage divider | Measure a 2.5 V midpoint with equal resistors and 5 V |
| Switched current | Measure 2.5 mA closed and zero open |
| LED troubleshooting | Correct reversed polarity and measure about 10 mA with 5 V and 290 Ω |

Check topology, values, probe targets, mode and fresh readings. Accept equivalent layouts
and use explicit lesson tolerances, normally 1% with an absolute tolerance near zero.
Give corrective feedback, recheck after undo and resume saved progress. Keep lessons and free
builds independent. Each lesson must be completable through ordinary workbench interactions.

### 6. Local projects

Provide New, Save, Save As, Open, Rename, Delete, Import and Export. Use timestamped
IndexedDB snapshots and separate recovery drafts saved 500 ms after committed changes.
Offer to resume or discard newer drafts. Validate versions, IDs, occupancy and values
before replacing the active document.

Accept when save/reload preserves layout, orientation, values, polarity, wires and switches
and recomputes the same readings. Invalid imports must preserve the active project and
history. Storage failures must retain in-memory edits and offer JSON export.

### 7. Desktop interface and camera

Give the viewport the largest area. Use a project and history toolbar, left component tray,
right inspector/instrument/lesson dock and footer for tool hints, selected hole and diagnostics.
Keep measurements visible during lessons. Use charcoal surfaces, teal controls, amber warnings,
tabular digits and text alongside color. Use a shallow overhead view, bounded orbit and pan,
cursor-centered zoom, damping, fit and top view.

Accept at 1024×768, 1280×720 and 1920×1080 with drawers on smaller screens, unobstructed
controls, visible focus and normal text contrast of at least 4.5:1. Support arrow navigation
and accessible socket information. Complete the divider and measure it with keyboard alone
and with a single pointer. Preserve selection after camera movement and resize.

## Ownership and integration

The lead owns root configuration, dependency lockfile, shared integration, app composition,
simulation orchestration, acceptance decisions and documentation. Each owner edits only the
assigned paths and colocated tests. Coordinate shared changes through the lead. The 20
planning agents below form the development roster. Record actual phase assignments and any
replacements in [PROGRESS.md](PROGRESS.md).

| Native agent | Responsibility | Exclusive paths |
| --- | --- | --- |
| `/root/review_architecture` | Domain architecture and validation | `src/model/` |
| `/root/topology` | Board and connectivity | `src/board/`, `src/sim/topology/` |
| `/root/review_dc` | Linear MNA | `src/sim/linear/` |
| `/root/led` | LED model and convergence | `src/sim/led/` |
| `/root/meter_engine` | Electrical measurement | `src/sim/meter/` |
| `/root/electrical_qa` | Independent analytical tests | `tests/electrical/` |
| `/root/workbench` | Blender materials and textures, runtime lighting and camera | `assets/blender/materials/`, `assets/blender/textures/`, `src/scene/workbench/` |
| `/root/review_3d` | Three.js and R3F asset integration, fallback, board geometry and highlights | `src/scene/assets/`, `src/scene/board/` |
| `/root/parts_3d` | Blender Python modeling and raw export, component visuals and dynamic wires | `assets/blender/models/`, `assets/blender/build.py`, `.cache/assets/raw/`, `src/scene/parts/` |
| `/root/interaction` | Picking and gestures | `src/interaction/` |
| `/root/editor` | Commands, state and revisions | `src/editor/` |
| `/root/desktop` | Desktop shell and design | `src/ui/shell/` |
| `/root/part_tools` | Parts tray and inspector | `src/ui/parts/` |
| `/root/meter_ui` | Instrument panel and probes | `src/instruments/` |
| `/root/storage` | Persistence and library | `src/storage/` |
| `/root/accessibility` | Keyboard access and verification | `src/accessibility/`, `tests/accessibility/` |
| `/root/lesson_engine` | Guided interface and evaluation | `src/lessons/engine/` |
| `/root/experiments` | Curriculum and fixtures | `src/lessons/content/` |
| `/root/browser_qa` | Browser workflows | `tests/e2e/` |
| `/root/visual_qa` | GLB optimization, validation, manifest, delivery and performance | `tools/assets/`, `public/models/`, `tests/visual/`, `tests/performance/` |

Topology, linear solving, LEDs, electrical measurement and independent electrical verification
use the custom `circuit_engineer` role.

The four asset specialists work independently against the same naming and scale conventions.
The modeling agent calls the materials agent's Python library and owns raw exports. Only
the optimization agent publishes the manifest and final GLBs. The integration agent consumes
that manifest and owns loading and fallbacks. The instrument and interaction agents use these
bindings for live state and picking. The lead reviews the first end-to-end export before
expanding the library and coordinates any shared package or build changes.

## Delivery order and gates

| Phase | Work and dependencies | Exit gate |
| --- | --- | --- |
| 0. Foundation | Initialize tooling, strict types, module boundaries, shared contracts, verification commands and progress tracking | Dev server, type checks, initial tests and production build pass |
| 1. Parallel foundations | Verify Blender setup and the first resistor export alongside board, camera, software contracts, linear fixtures and desktop work | Resistor GLB and fallback align at all rotations, accurate board and independent linear suite pass |
| 2. First circuit | Integrate editor, renderer, resistor and battery visuals, solver and minimal save/load | Complete the divider workflow through the UI with loaded and fallback models |
| 3. Component behavior | Complete editing, properties, switch and LED models and procedural routing. Add LED calculations after linear verification | All parts pass placement, independent visual state, electrical and history checks |
| 4. Instruments and persistence | Integrate meter housing, probe tips, dynamic leads and display alongside the project library | All modes, named saves, recovery and JSON round trips pass across restarts |
| 5. Education and polish | Integrate lessons, environment assets, materials, lighting, layouts, keyboard access and camera refinement | All five lessons and desktop usability checks pass |
| 6. Release verification | Run full suite, independent electrical review, GLB validation, profiling and documentation | All mandatory criteria including asset budgets pass with recorded evidence and limitations |

The first integrated workflow places a 5 V battery and two 1 kΩ resistors in series.
Verify 2.5 V at the midpoint and 2.5 mA. Open the return below the lower resistor and
verify 0 A and a 5 V midpoint. Undo, save and reload. Verify the original values again.

## Verification and definition of done

| Electrical fixture | Expected result |
| --- | --- |
| 5 V across 1 kΩ and 9 V across 3 kΩ | 5 mA and 3 mA respectively |
| Equal 5 V divider with two 1 kΩ resistors | 2.5 V midpoint, 2.5 mA, 6.25 mW per resistor |
| Divider return open | 0 A, midpoint at 5 V |
| 1 kΩ in parallel with 1 kΩ or 2 kΩ | 500 Ω or about 666.667 Ω |
| 5 V with LED and 290 Ω or 90 Ω | About 10 mA or 30 mA with overload warning at 30 mA |
| Reversed LED at 5 V | Less than 6 nA and no glow |
| Shorted ideal source | Source-short diagnostic and no fictitious current |
| Two parallel 5 V sources and 1 kΩ load | 5 mA through load, individual source currents indeterminate |
| Parallel 5 V and 6 V sources | Contradictory-source diagnostic |
| Independent circuits | Independent solutions, no shared voltage reference |
| Reversed DC probes | Same magnitude with opposite sign |
| 10 V bridge with 1 kΩ/1 kΩ and 2 kΩ/1 kΩ legs, 1 kΩ midpoint link | Midpoints 60/13 V and 50/13 V, link current 10/13 mA |

Use explicit absolute and relative numerical tolerances. Require current balance within
1 nA and power balance within 1 µW for reference circuits. Test invalid and duplicate IDs,
node splitting, cancelled gestures, late results after undo, stale readings, quota failures,
corrupt files, lesson recovery and fault isolation independently.

Run Chromium and Firefox with WebGL 2, high-DPI, touch and keyboard coverage. Pin the
Chromium visual environment. Record hardware, browser version, frame times and resource
counts on a repeatable populated board. Target 60 FPS during camera movement, at least
30 FPS on the reference scene, no unnecessary idle frames and a typical solve under 16 ms.
Check correct picking across camera positions and no sustained geometry or texture growth
over 20 load-and-clear cycles.

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`,
`npm run test:visual` and `npm run build`. Each milestone needs relevant passing tests
and a production build. Record any environmental blockers or unexecuted checks.
Release requires every feature and experiment above, verified persistence and measurements,
desktop and accessibility review, performance evaluation, passing tests and build, and
accurate documentation of assignments, outcomes and known limitations.
