# CircuitLab 3D V2 implementation plan

This is the historical proposal. See [implementation status](PROGRESS_V2.md) for the five-worker upgrade and measured results.

**Status — proposal for approval.** The working baseline is [V1](PLAN.md) at local
tag `v1.0.0`, commit `a6693fcf4bfd585fcfb8524825d69a74893adca6`. The development
branch is `feature/advanced-electronics-lab`. [Progress](PROGRESS.md) distinguishes
measured results from targets. This plan authorizes no implementation by itself.

## 1. Scope and priorities

The first end-to-end V2 demonstration should let a student open a saved RC circuit,
adjust a source, focus on a capacitor, capture its charging curve, measure a time
constant, compare it with theory, then reopen the project and repeat the measurement.
Keep the existing five lessons and the V1 divider working throughout.

| Priority | Release boundary |
| --- | --- |
| Essential V2 | V1 compatibility, unrestricted horizontal orbit, vertical movement and inspection views, accurate multi-pin placement, typed registry, named variants and reusable modules, verified DC operating point, transient and small-signal AC, RLC, adjustable resistance, basic diodes, sources and switches, basic digital gates, DMM, two-channel scope, probes, logic analyzer, gallery and verified introductory projects |
| Advanced V2 increments | Two interacting boards, current-limited supply, bipolar and field-effect transistors, op-amp, comparator and 555 models, feedback and digital memory, explicit mixed-signal bridges, restricted model-card import and corresponding advanced projects |
| Outside these releases | Arbitrary SPICE decks or scripts, proprietary simulator compatibility guarantees, PCB design, microcontroller firmware, RF/layout parasitics, component destruction and device qualification |

Ship an advanced family only after its model, editing, instruments, persistence and
verification pass together. The essential release must pass its own analysis and
project gates. An unavailable engine or unsupported combination must be identified by
part and mode, with a remedy. Never supply a placeholder trace, silently omit a part
or substitute a different analysis.

## 2. Existing implementation and migration points

| V1 evidence | Decision for V2 |
| --- | --- |
| `src/board/index.ts` defines 830 holes, 134 groups and split rails on one `bb830`. `src/interaction/index.ts` finds a second pin from the first. | Keep the layout and numbering. Introduce board instances, a position index and named multi-pin footprints. |
| `src/model/{circuit,schema,index}.ts` and `src/sim/contracts.ts` encode four component kinds and two-terminal branches. Defaults also occur in interaction, palette and inspector code. | Preserve strict V1 readers. Derive V2 parameters, pin validation and inspector fields from a registry. Wires remain connections. |
| `src/editor/` separates visual edits from electrical history. `src/lab/analysis.ts` currently solves synchronously and compares meter configurations. | Preserve immutable commands. Separate electrical revision, run identity, measurement selection and view state before introducing workers. |
| `src/sim/` merges ideal links, partitions islands, handles source constraints and solves DC by modified nodal analysis with pivoting, residual checks and bounded LED iteration. | Keep the tested DC path and signed meter conventions. Generalize topology ahead of the engine boundary. Keep React, WebGL, workers and file APIs outside the pure core. |
| `src/scene/` already caches GLBs, uses fallback geometry and instances repeated parts. `src/scene/Viewport.tsx` raycasts parts separately from a fixed world plane. | Preserve assets, demand rendering and instance IDs. Add board-local picking, dynamic framing and reusable preview geometry. |
| `src/storage/` validates exact V1 envelopes and lesson versions. Its version-1 database upgrade creates both stores unconditionally. `src/projects/` parks a free build during a lesson. | Preserve V1 data and the save-race protections. Use an independent V2 database, explicit migration and a gallery that opens copies. |
| `src/lessons/` has five trusted lesson definitions, live checks and ordered milestones. | Keep those checks. Add data-only project packs and bounded evaluation rules. |

The reference hardware used 117 main-pass calls and 107,562 triangles. V1's combined
orbit/wire benchmark passed, but a wiring segment reached 49.5 ms p95. Measure the
two paths independently in V2. See the [checkpoint evidence](PROGRESS.md).

## 3. Camera, editing and assets

### Reproduced camera limits

In the production preview at 1440×900, Chromium started at −10° yaw and 32° polar
angle (measured from up). A right-button drag across 80% of the canvas reached −83.1°.
A second identical drag stayed there. An upward drag stopped at 60.2° polar. Top and
Fit returned to 0°/0° and −10°/32°. Undo remained disabled and the starter meter
remained +2.130 V. The problem is reproducible independently of circuit state.

`src/scene/workbench/index.tsx` clamps azimuth to ±1.45 rad, polar angle to 1.05 rad,
the target to fixed X/Z ranges and distance to a fixed minimum. `framing.ts` uses one
workbench center. The installed `three-stdlib` controls also change cursor-zoom behavior
near the horizon in ground-plane pan mode. See the [OrbitControls API](https://threejs.org/docs/pages/OrbitControls.html).
Removing just one clamp would leave focus, near-horizontal picking and damping unresolved.

### Planned interaction contract

1. Keep one camera controller behind typed commands. Right drag orbits horizontally
   without yaw stops and vertically from overhead to the mat clearance limit. Support
   left-drag orbit in explicit navigation mode, middle drag or Shift + right drag for
   screen-space pan, wheel/trackpad zoom and two-finger pan/pinch. The default primary
   action still edits. Use time-based damping and respect reduced motion.
2. Compute target, distance range, clipping planes and pan bounds from active board,
   instrument and selected-object bounds. Maintain clearance above the mat, including
   at close zoom. Zoom about the pointer's hit point or a view-facing plane through the
   target at shallow angles. Prevent jumps near a parallel ray. Preserve relative zoom
   across resize, drawer changes and aspect ratio changes.
3. Provide Home/reset, Fit board, Fit all, Top, Front, Left/Right side, Perspective
   and Focus selection. Home restores the default composition. Fit preserves the viewing
   direction. Use stable up vectors and orthographic projections for exact inspection
   views. Focus frames the selected instance, wire route or socket with 15% padding.
   Derive bounds from the selected instance transform, never the whole batch.
   Clear residual motion before a preset. Accumulate repeated angle commands exactly.
4. Give each pointer sequence one owner. Suppress placement during navigation and
   multi-touch. On release, recompute stationary hover from the new camera. Preserve
   an existing wire anchor while navigating. Escape, blur, capture loss and cancellation
   must never commit partial edits. Exact side/front views retain selection and the
   socket picker. Disable ambiguous plane drops with a visible Top-view shortcut.
5. Transform the ray into each board's local frame, filter by surface bounds and depth,
   and resolve raised pins and jacks with dedicated targets. Lock a moving part to its
   chosen plane until deliberate transfer. Snap the first pin within 1.2 mm. Rotate all
   named offsets in 90° steps about it, require exact socket matches for every other pin,
   check occupancy, trench and body clearance, and commit once. Show the failing pin
   and reason. Never redirect a collision to another socket.
6. Index sockets spatially, cache occupancy per revision, process the last pointer
   position once per frame and reuse dynamic wire buffers. Keep full validation on
   commit. Provide keyboard pan, preset buttons, focus and socket navigation. Separate
   keyboard focus from hover. Include a textual list of connected pins and strips.

**Acceptance.** In both browsers, orbit twice through 360° in each direction, tilt
from overhead to a low view, and apply 24 successive 15° commands without drift over
0.5°. Check every preset, pan, reset, selection focus and drawer resize at DPR 1 and 2.
Verify socket IDs at board corners, rails and trench, all rotations, cancelled gestures
and batch reordering. Camera-only actions preserve history, probes, selection, run ID
and readings. Settled views render zero additional frames over two seconds.

### Hybrid asset pipeline

Retain Blender 5.0.1 Python recipes, seeded exports, glTF validation, optimized hashed
GLBs and local loading. Share a versioned package footprint between Blender and the
registry. Export Y-up meters and convert once to board millimeters. Name pin 1, polarity
marks, each contact, jack, display and moving pivot. Extend manifest validation to
versioned package identifiers containing digits. Reuse one package across variants.

Three.js owns sockets, cables, bands, LEDs, controls, probe motion, labels, LCDs and
waveforms. Every model has an immediately usable procedural fallback. Compare visible
lead tips and named anchors with electrical pin locations to 0.05 mm at all four rotations,
including a DIP across the trench. Verify identical editing, readings and saved files
with loaded, missing and malformed models. Validate source and optimized dimensions,
pivots and fixed-camera renders. No runtime Blender or remote model service.

## 4. Shared contracts, registry and persistence

The lead freezes the following boundaries and example fixtures before parallel feature
work. Names describe proposed interfaces. Preserve the public V1 contracts as adapters
until every V1 test passes through the new path.

| Boundary | Data and invariant |
| --- | --- |
| `CircuitDocumentV2` | Version, board instances and poses, component instances with stable IDs, definition versions, SI parameters and named pin attachments, jumpers and visual bends, source settings and referenced local definitions. No scene objects or calculated results. |
| `ContactRef` and `PinRef` | A discriminated reference to a board socket, component pin, module port or instrument jack. Include owning instance ID, terminal ID and instance path. Use collision-safe tuple keys. Keep a logical pin separate from its physical attachment. |
| `PartDefinition` | Stable type/version, metadata, parameter schema, pin roles, electrical model key, package key, supported analyses and interaction capabilities. Serializable data only. |
| `CompiledCircuit` | Canonical nets by contact, oriented elements with named terminals, references, source/probe maps, per-island diagnostics and a mapping back to original IDs. No rendering or storage dependencies. |
| `AnalysisRequest` | Project generation, electrical revision, monotonic run ID, analysis kind and settings, engine/model versions, requested channels, series connections and optional digital stimulus. |
| `AnalysisResult` | Matching identity, status, diagnostics and provenance. DC scalars, time samples with discontinuities, frequency vectors with complex values, or timestamped logic transitions. Declare units, sign, valid intervals and missing data explicitly. |
| `InstrumentSession` | Connection IDs, trigger, scales, cursors and run selection. Save optional settings separately. Probes, runtime buffers, camera and history do not change saved topology. |
| `ProjectPack` | Versioned manifest, supported save, guide, verification rules and evidence with required engine, model and content versions. |

**Data flow.** Validated command → immutable document → expand instances → resolve
contacts and ideal links → check capabilities and references → request analysis →
accept matching results → update instruments, scene and lesson checks. Camera motion,
wire color and bends skip solving. Time-varying switches remain elements during a run.
A closed static ideal link may be merged. Insert a temporary current sensor at a lifted
pin before merging links. Preserve board-to-pin and red-to-black polarity.

### Registry and contribution workflow

- Store metadata, SI units, defaults, ranges, presets, terminal roles, parameter
  dependencies, pin maps and mounting constraints in distinct pure definition records.
  Register electrical adapters in `src/sim/`, Three.js bindings in `src/scene/` and
  editor affordances in interaction/UI modules. Resolve these by stable IDs at composition.
  Keep strict core typing and import restrictions for new domain directories.
- Generate the palette, default placements, editable fields, units, validation and
  capability labels from the same definitions. Trusted code registers new model
  implementations explicitly. Extensions using an existing model add a definition,
  package mapping and tests without editing the solver, inspector or drawing code.
- Let a student clone a supported definition, name it and change validated values
  within its model bounds. Pin the base model version. Store only allowed overrides.
  Package a selected circuit as a reusable subcircuit with named ports, an internal
  document, declared parameters and a pin-to-port map. Place a generic module with
  accessible ports. Offer an expanded inspection view.
- Resolve dependencies in a directed acyclic graph. Flatten with unique instance paths,
  local internal nets and only declared port connections. Reject cycles, duplicate IDs,
  missing definitions and ambiguous direction or power mappings before modifying history.
  Start with depth 8, 256 devices introduced by modules and 512 internal module nets
  in total. Preflight expansion counts. These are expansion limits only. Preserve
  flat V1 circuits on their existing path, including a migration fixture with 257
  components. Report any separate engine capacity limit before running an analysis.
- Require a contributor template with model equations or upstream reference, units,
  assumptions, tested range, unsupported conditions, footprint drawing, asset license,
  analytical and negative fixtures, save/reload and placement checks. CI checks
  uniqueness, defaults, pin bijections, feature coverage and fallback behavior.

**Acceptance.** A contributor adds a 4.7 kΩ resistor variant with data alone. Two
instances of a divider module share no internal nets. Editing one instance cannot
silently mutate the other. A module and its explicitly wired equivalent produce the
same signed readings. A missing model yields an actionable diagnostic.

### Compatibility and multiple boards

1. Continue validating V1 envelopes, documents and milestones with their exact readers.
   Give a migrated board the deterministic ID `board-1`. Map every hole, polarity,
   rotation, wire ID, bend, color, source setting and lesson step. Preserve V1 device
   equations and valid values even outside new-part UI presets. Mark a genuine
   incompatibility with an explanation. Offer circuit-only recovery for obsolete lesson
   progress with explicit consent.
2. Read V1 named saves and current/parked drafts without modifying them. Write new
   projects and recovery copies to a versioned V2 database with guarded upgrades.
   Preserve source IDs as provenance. Explicitly save upgraded copies under new IDs.
   Transactionally commit a new project before retiring its V2 draft. Reject stale
   asynchronous imports, saves and draft callbacks after workspace changes.
3. Portable V2 JSON carries all local variant and module definitions by value, with
   versions. Resolve built-ins from a pinned catalog. Never embed scripts, executable
   models, remote URLs or raw solver buffers. Validate before replacing the workspace.
   Offer V1 export only when a lossless conversion exists. Report what prevents it.
4. Support one board initially. Unlock a second when board-scoped keys, plane selection,
   camera fit and performance pass. Equal socket names and rail group IDs on separate
   boards must remain isolated until explicitly wired. Moving a whole board updates
   routes without changing connectivity. Removing a board with attached wiring requires
   a preview and one undoable command.

Test named projects, imports, parked lessons and recovery drafts from the V1 tag.
Round-trip the divider, both demo LEDs and all five lessons. Reject corrupt or future
schemas, recursively expanding definitions and interrupted writes without replacing
the active document, original data or undo history. A fresh profile must open exported
custom variants and modules offline.

## 5. Simulation decision and feasibility gates

### Options

| Option | Correctness and extensibility | Browser, cost and distribution |
| --- | --- | --- |
| Extend the existing TypeScript solver | Excellent fit for V1's explicit source diagnostics, piecewise LED and simple resistor networks. Linear AC and companion models are tractable. Adaptive integration, consistent initialization, nonlinear Jacobians, timestep control and compact device models would require sustained numerical development. | Already local, small and tested. Dense factorization becomes expensive as circuits grow. Existing dependencies still need normal license review. |
| ngspice in a dedicated WebAssembly worker | Preferred trial for operating point, transient, small-signal AC and semiconductor models. Validate model cards, convergence and sign mappings independently. Keep educational diagnostics outside the engine. | Upstream lists a [browser implementation](https://ngspice.sourceforge.io/resources.html). A reproducible wrapper, payload size, memory, cancellation and redistribution remain to be demonstrated here. |
| Xyce as an alternative | Established SPICE-compatible simulator useful for independent offline comparisons. Its [C++ and Trilinos dependencies](https://xyce.sandia.gov/about-xyce/) increase the initial browser build burden. | [Upstream source and license](https://github.com/Xyce/Xyce) identify GPL-3.0. No V2 browser dependency proposed. |

**Decision.** Keep the existing synchronous solver for supported V1 DC networks.
Route a complete coupled analog island to exactly one engine for a given analysis.
Use one worker-backed ngspice adapter for the expanded analog set if the trial passes.
Use a deterministic event solver for pure digital networks. Display the chosen model,
analysis, engine version and warnings. Never silently change accuracy or mix numerical
solutions within one island.

**Licensing gate.** Use the [ngspice 47 manual, chapter 29](https://ngspice.sourceforge.io/docs/ngspice-47-manual.pdf#page=757)
as a starting point. Upstream describes a modified BSD core and separate terms for
components including LGPL-covered numparam and tclspice. Audit the pinned source,
statically linked modules, dependencies, build flags, wrapper, sample circuits and
every model card. Record notices, source and relinking obligations as applicable.
Exclude unnecessary optional modules. Do not redistribute a build or vendor model
until its exact terms are reviewed. A working browser demo alone does not settle this.

### First technical trial after approval

- Pin an upstream source release and Emscripten toolchain. Build a minimal single-thread
  worker module locally. Adapt the [shared-library interface](https://ngspice.sourceforge.io/shared.html)
  for a bounded netlist input and numeric vectors. Prototype `ngSpice_Circ` and
  `ngGet_Vec_Info` or a fixed batch entry if the shared frontend requires unavailable
  threading. Verify fresh initialization between runs. No interactive console or
  arbitrary command channel. Avoid a mandatory cross-origin isolation requirement
  for the initial deployment. [Emscripten pthread documentation](https://emscripten.org/docs/porting/pthreads.html)
  explains the additional headers required by shared memory.
- In Chromium and Firefox test V1 divider parity, bridge balance, independent islands,
  an RC step, an RL step, a complex RC sweep and a diode curve. Compare with analytical
  fixtures and an independently authored native reference deck. Validate sample order,
  units, cancellation, repeated runs, bad topology, convergence errors and offline loading.
- Proposed trial limits on the recorded laptop are ≤6 MiB compressed additional engine
  payload, ≤2 s cold initialization with local assets, ≤256 MiB worker memory and
  ≤500 ms warm solve for a 10,000-point RC capture. Record download, compilation,
  simulation and transfer separately. Repeat after 20 runs with no sustained growth.
  Measure the heap and peak process memory separately where available.
- If packaging, licensing or numerical gates fail, keep V1 operational. Present the
  failed measurements before adopting a replacement. The bounded alternative is a
  TypeScript linear RLC solver with complex MNA for AC, backward Euler companion models
  for startup, trapezoidal integration and step rejection for transients. Require the
  same fixtures and timestep refinement. Defer unsupported nonlinear analyses. Do not
  maintain two unverified implementations of the same new feature.

### Execution and analysis semantics

- Build canonical node IDs without user strings. Preserve the origin map for diagnostics.
  Determine reference domains from conductive paths, distinguish isolated sense inputs
  and track controlled-source dependencies. Assign one reference per independent
  domain, preferring battery negative. Never join unrelated grounds merely to satisfy
  SPICE node 0. Reject a coupled model whose reference constraints cannot be represented.
- Preflight the requested mode, model versions, floating nodes, ideal-source conflicts,
  invalid initial conditions and indeterminate current paths. Reproduce V1's LED
  equation explicitly in the adapter or reject that combination until parity passes.
  Keep healthy islands usable. No covert resistors or invented zeroes to hide singularity.
- Allocate IDs at dispatch. Invalidate on load, electrical edit, undo/redo, insertion
  change or analysis restart. Clear affected readouts, emission and lesson checks
  while pending. Accept only matching generation, revision, run, mode and channel set.
  A changed passive probe can reuse an existing valid vector. Discard late chunks.
- Run one heavy worker at a time. Transfer bounded [array buffers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)
  in chunks with backpressure. Start with eight requested analog vectors, 100,000
  accepted samples per capture, 4,096 AC points and 10 s wall-time limit. Use a
  watchdog and [terminate the worker](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate)
  if a synchronous native call cannot yield. Cancel must release the UI within 100 ms.
  Show truncated or failed capture status and require an explicit rerun.
- **DC operating point.** Capacitors open and ideal inductors short at equilibrium.
  Model explicit winding resistance where configured. Report ambiguous ideal loops,
  bias, branch currents and dissipation with the original sign conventions.
- **Transient.** Solve the initial bias by default. Expose explicit capacitor voltage
  and inductor current with consistency checks. Align steps to source and switching
  events. Bound maximum step by the fastest relevant time constant, period and edge.
  Check convergence by halving it. Preserve accepted timestamps and both sides of
  discontinuities. Pause, step, stop and reset are simulation operations. If the
  backend only supports batch capture, label playback controls separately.
- **Small-signal AC.** Require a valid DC bias and nonzero complex excitation. Linearize
  around that bias. Sweep positive frequencies on linear or log axes. Return complex
  voltages and currents, gain `20 log10 |Vout/Vin|` and phase. Mask undefined ratios
  and phase at negligible magnitude. For resonance tests use at least 120 log points
  per decade and refine the peak bracket until its width is under 0.5% of peak
  frequency. Report unresolved peaks at the sample cap. No large-signal clipping
  predictions from AC.
  See [ngspice analysis definitions](https://ngspice.sourceforge.io/docs/ngspice-47-manual.pdf#page=40).
- **Digital.** Use integer picosecond timestamps, delta cycles for simultaneous inputs,
  0/1/X/Z values and deterministic propagation delays. Resolve floating pins and
  conflicting drivers explicitly. Stop and report oscillation after 100 delta cycles
  at one timestamp or 100,000 events. At each tick apply simultaneous inputs as a
  batch, resolve drivers, evaluate affected gates in stable instance order and queue
  zero-delay outputs for the next delta. Require identical replay and report any
  iteration limit as nonconvergence. For the essential digital labs use declared
  logic supply rails, digital switches and timed logic sources in one digital domain.
  A digital clock emits logic events directly. A physical voltage pulse is an analog
  stimulus. Analog observation through a threshold probe cannot drive logic gates.
  Permit bidirectional mixed-signal circuits only through tested threshold and
  finite-output-impedance bridges with synchronized events.

### Restricted import, advanced and disabled by default

User variants and reusable modules remain data. Start with allowlisted numeric
`.model` cards for supported diodes or transistors only. Parse a documented ASCII
subset into a typed representation with explicit SPICE suffix rules, finite numbers,
unit conversion and per-field bounds. Require a user-confirmed pin map and provenance.
Generate a fresh canonical netlist from validated values. Never forward raw user text.
The [ngspice manual](https://ngspice.sourceforge.io/docs/ngspice-47-manual.pdf#page=438)
documents command facilities beyond circuit descriptions.

Reject arbitrary directives, analyses, scripts, control blocks, expressions, includes,
library paths, dynamic code models, external resources, encrypted decks, unsupported
syntax and unknown fields. Initially cap input at 64 KiB, 64 cards and 64 fields per
card. Run parsing under resource limits with no host file or network bridge. Test
malformed, oversized and nested inputs, Unicode ambiguity, unexpected tokens, duplicate
keys and unsupported suffixes. Failure leaves the current workspace intact. General
SPICE subcircuit import stays out of scope. Student-built modules use the typed format.

## 6. Library and electrical acceptance

These ranges are **proposed V2 validation envelopes**. They do not establish manufacturer
ratings or guarantee that all parameter combinations are numerically resolvable. Pin the tested
parameter set, temperature, units, model version, supported modes and exclusion reasons
in each definition. Reject settings outside the verified envelope. Keep existing V1
values and equations on the compatibility path. E denotes essential, A advanced.

| Part | Proposed electrical model and limits | Minimum independent acceptance |
| --- | --- | --- |
| E · Resistor, battery, LED, wire and SPST | Preserve V1 defaults, polarity, ideal connections and overload warning. Resistance positive and finite, voltage finite. | All V1 fixtures, including reverse leakage, independent faults and redundant supplies. |
| E · Capacitor | Ideal C, 1 pF–10 mF, initial voltage ±30 V. No leakage, ESR or breakdown unless modeled separately. | Open at DC. A 5 V step into 1 kΩ and 1 µF gives 3.1606 V at 1 ms. Check discharge and charge continuity. |
| E · Inductor | Linear L, 1 µH–10 H, initial current ±2 A. Optional 0–100 Ω series resistance. No saturation or coupling. | With 100 Ω and 100 mH at 5 V, reach 31.606 mA at 1 ms. Test opening an invalid ideal path. |
| E · Potentiometer and rheostat | Linear two-section divider or two-terminal segment, 10 Ω–10 MΩ total, wiper 0–100%. Merge zero-length sections exactly. No contact noise. | Midpoint halves unloaded voltage. Verify loaded divider, monotonic sweep and both end stops. |
| E · Rectifier and Zener diodes | Pinned exponential diode model with finite series resistance. Zener knee 2.4–15 V specified at a 1–20 mA test current. Validate at 27 °C, ≤30 V and ≤100 mA in characterized regions. No avalanche damage or recovery claims. | Compare forward and reverse curves, half-wave conduction and loaded regulation above and below the knee. |
| A · BJT | Named C/B/E terminals, NPN then PNP, pinned Gummel–Poon cards. Initial forward gain 20–300, ≤20 V and ≤50 mA magnitude, 27 °C. No thermal or breakdown accuracy. | Compare cutoff, active bias, saturation and common-emitter gain with independent reference data. |
| A · MOSFET | Long-channel level-1 NMOS then PMOS, explicit body connection, threshold magnitude 0.5–5 V, terminal differences ≤20 V. Exclude power, subthreshold and high-frequency accuracy. | Sweep transfer and output curves, verify off, triode and saturation regions, polarity and body connection. |
| A · Op-amp | Supply-aware finite-gain controlled output, gain 10³–10⁶, 3–30 V total supply, documented rail headroom. DC/low-frequency only until bandwidth and slew are characterized. | Buffer, inverting stage, gain of two, clipping and invalid common mode. |
| A · Comparator | Differential threshold with powered push-pull output, 3–15 V supply and 0–500 mV hysteresis. No open-collector behavior in this model. | Check both sweep directions, initialization and output rails. |
| A · 555 | Behavioral latch with reset, control pin, discharge switch and default ⅓ and ⅔ supply thresholds. 5–15 V supply, 1 kΩ–1 MΩ timing resistors, 1 nF–100 µF. No silicon delay accuracy. | With both resistors 10 kΩ and C = 1 µF, steady-state high ≈13.86 ms and low ≈6.93 ms. Test reset and startup separately. |
| E · Logic | Powered NOT, AND, OR, NAND, NOR, XOR, XNOR and buffer. Discrete 3.3/5 V domains, 1–1,000 ns delays. Ideal logic levels. Sequential state is advanced. | Exhaust truth tables, simultaneous events, disconnected supplies, floating inputs, contention and deterministic adders. |
| E · DC, AC, pulse and clock sources | Instrument models below. Sine excitation has separate bias, transient peak and AC phasor. Clocks use timed edges at 0.1 Hz–100 kHz, duty 1–99%. | Verify loaded offset, polarity, source conflicts, periods, edge times, duty and AC normalization. |
| E · Additional switches | Momentary normally open/closed and break-before-make SPDT. Static ideal contacts or timestamped transitions with explicit finite on/off resistances and 0–10 ms dead time. No bounce. | Confirm mutually exclusive throws, released state, event ordering, undo and no accidental supply short. |

Follow the [ngspice device-model documentation](https://ngspice.sourceforge.io/docs/ngspice-47-manual.pdf#page=143)
for simulator-specific parameters. Every new card needs its own evidence. Reusing a
package or matching its appearance does not establish electrical equivalence.

## 7. Instruments and desktop workflow

A supply or generator is a real source element with physical terminals. Its controls
update the document and invalidate the electrical run. A display observes solver data.
A current probe may add a documented temporary branch. Never derive readings, sampling
time or trigger crossings from rendering frames. The 3D instrument, dock, accessible
readout and CSV export must agree on channel, units, run and validity.

| Instrument | Controls and behavior | Acceptance |
| --- | --- | --- |
| Adjustable bench supply | 0–30 V DC, output enable, polarity, voltage and signed delivered current, selectable ideal or 0.01–10 Ω series resistance. Disabled output disconnects. Advanced 1 mA–2 A current limit requires an actual CV/CC model. | 5 V across 1 kΩ reads 5 mA ideally. Test droop with 10 Ω series resistance, reverse power, open circuit and fault. In CC mode a 2 mA limit into 1 kΩ gives 2 V. |
| Function generator | Sine, square, triangle and pulse. 0.1 Hz–100 kHz, 1 mV–20 V peak-to-peak, ±10 V offset, phase and 1–99% duty where applicable. Expose finite rise/fall and 0 or 50 Ω source resistance. Reject impossible timing and undersampled settings. | Compare DC mean, extrema, period, phase, duty, edge time, load division and integrated RMS. A 2 Vpp unbiased sine into high impedance has 0.7071 V RMS. |
| Voltage and current probes | Differential voltage within one reference domain. Signed branch current or temporary ideal series sensor. Show positive orientation. Keep manual ammeter connection across an opened path. | Swap sign, remove sensor and restore the circuit. Reject bypassed, indeterminate, cross-domain and supply-short cases. Unavailable values clear immediately. |
| Digital multimeter | Keep V1 voltage, resistance and DC current. Add instantaneous, time-average, total RMS and AC-only RMS over explicit windows, with mode, polarity and sample status. Resistance remains limited to disconnected passive resistor networks. | Check DC parity, zero, OL, reversed probes, ramps and an offset sine. For 1 V DC plus a 2 Vpp sine over whole periods, total RMS is √1.5 V and AC-only RMS is √0.5 V. |
| Dual-channel oscilloscope | CH1/CH2 differential inputs, independent V/div, offsets, shared s/div, zoom, cursors, rising/falling threshold, channel, holdoff, pretrigger and auto/normal/single capture. Show min/max, peak-to-peak, period, frequency, delay and RMS. | Trigger the selected slope, retain pretrigger data, show waiting when no crossing occurs, freeze a single acquisition and compare inter-channel delay. Detect clipping or insufficient samples. Scaling never changes calculated values. |
| Frequency response | Select output and excitation, sweep bounds and points per decade. Show linear magnitude or dB, phase, cursor and cutoff. Keep AC phasors distinct from transient captures. | Verify RC −3.0103 dB and ±45° at cutoff and RLC resonance. Hide undefined ratios. |
| Logic analyzer | Up to eight named channels, edge/pattern trigger, cursors, binary and bus display, X/Z, pulse width and event times. Analog observation uses explicit low/high thresholds with undefined middle band. | Compare timestamps and truth tables, preserve short pulses, disclose unknowns and flag overrun. Test a half adder and all eight full-adder input cases. |

**Waveform calculations.** Store solver-accepted times and values. Interpolate thresholds
and window boundaries on continuous segments only. For linear samples a and b over
duration Δt, accumulate Δt(a+b)/2 and Δt(a²+ab+b²)/3. Normalize by elapsed time before
taking RMS. For AC-only RMS integrate the squared distance from the time-weighted
mean in a second pass to avoid cancellation with large DC offsets. Use 1% of the
reference RMS plus 1 µV or 1 nA absolute tolerance, including zero-input tests. Integrate digital
levels as steps. Exclude invalid gaps, report incomplete windows, and require two
matching edges for period. Decimate only for drawing with a per-pixel min/max envelope.
Never interpolate over a discontinuity, dropped chunk or changed circuit.

**Interface.** Keep the parts tray, inspector and center canvas. Put acquisition and
analysis results in a resizable bottom panel, collapsible or expandable. At 1280×720
reserve at most 220 px for the panel while editing. Use exclusive drawers below
1200 px. Keep source output status visible when changing instruments. Offer run, stop,
reset, capture, probe selection, cursor measurements, data tables and keyboard shortcuts
with visible focus, units and text alongside color. Respect reduced motion. No silent
extrapolation, stale numbers or mandatory drag-only operations.

## 8. Educational projects and gallery

Create **root `projects/` during approved implementation**. The existing `src/projects/`
is workspace management. Reserve `/root/experiments` exclusively for authoring, documenting
and verifying packs. The separate gallery owner implements discovery and rule evaluation.
The independent verifier reproduces acceptance before publication.

| Directory under `projects/` | First verified material | Later, gated by model support |
| --- | --- | --- |
| `basic-electronics/` | Ohm's law, breadboard continuity, series/parallel networks and LED polarity | Half-wave and full-wave rectification, Zener regulation |
| `network-theory/` | Kirchhoff current and voltage laws, superposition, Thévenin, Norton and Wheatstone bridge | Loaded networks using reusable subcircuits |
| `analog-electronics/` | Diode clipping or a rectifier with measured conduction intervals | Transistor amplifier, inverting/non-inverting op-amp, comparator and 555 oscillator |
| `digital-electronics/` | Truth tables, half adder, full adder and clock timing | SR latch and basic digital memory after feedback verification |
| `signals-and-systems/` | RC charge/discharge, RL response, RLC resonance, low-pass and high-pass filters | Loaded filters and amplifier frequency response |

Each `projects/<category>/<slug>/` contains the following deliverables.

- `manifest.json` identifies author, title, difficulty, duration, objectives, prerequisites,
  required parts, model and engine capabilities, lesson version and publication status.
- `starter.json` and `solution.json` are valid portable saves opened by the normal import
  path. Include a pin map and instrument setup separately. Standalone V1-compatible
  packs use `experiment: null`. No fabricated readings in project documents.
- `README.md` contains the parts list, circuit diagram or socket map, relevant theory,
  step-by-step procedure, calculated values, expected measurements and waveform shapes,
  assumptions, tolerances and likely faults. For a DC-only exercise state that no
  time-domain capture is required.
- `checks.json` declares bounded conditions for topology, mode, polarity, fresh readings,
  waveform metrics, negative cases and acceptable equivalent layouts. `verification.json`
  records revision, fixture digest, solver/model versions, run settings, expected and
  measured results, tolerances, browser outcomes, reviewer and reproduction commands.

**First numerical examples.** The author should derive these from the schematic and
confirm them in the application before publication.

| Lab | Expected result and deliberate fault |
| --- | --- |
| Thévenin and Norton | A 5 V divider with 2 kΩ above 1 kΩ gives 5/3 V open, 2/3 kΩ equivalent and 2.5 mA Norton current. A 1 kΩ load gives 1 V. Detect a missing return. |
| Superposition | Feed a node through separate 1 kΩ resistors from 5 V and 2 V sources with a third 1 kΩ to common ground. Contributions are 5/3 V and 2/3 V, total 7/3 V. Replacing a deactivated source with an open circuit should fail the check. |
| Wheatstone bridge | Reuse the V1 10 V bridge. Verify 60/13 V and 50/13 V midpoints, 10/13 mA through the 1 kΩ link, then zero link current at balance. Reversing the ammeter reverses the sign. |
| RC and digital | Reproduce the 1 ms RC time constant from the transient fixture and detect a missing capacitor. For a full adder, verify all eight input cases and reject floating carry-in. |

**Publication.** Generate a catalog from verified manifests. Revalidate both saves,
replay every step and a wrong answer, check against theory or an independent reference,
complete both browser workflows, export/reopen, and invalidate evidence when inputs or
models change. Omit drafts and failures. Explain missing prerequisites on the current
device. Never pass a project using its own expected-value file as a sample source.

Students can filter the gallery by topic, difficulty, instrument and duration, preview
a guide, open a working copy, reveal progressive hints, reset and resume. Park the
current free build safely. Retain ordered progress and require fresh checks after edits.
Bundle guides and catalogs locally. Disable raw HTML and executable lesson content.
Essential acceptance requires the five V1 lessons plus at least one verified new pack
per category, including an RC capture and a logic truth table. Publish the remaining
packs individually as their prerequisites pass.

## 9. Native agent assignments and dependencies

All 20 IDs below are real native agents that performed planning reviews. These are
**proposed future implementation assignments**. The five electrical specialists use
the custom `circuit_engineer` role. Retain IDs when available. If a session expires,
record the replacement's actual ID before assigning it work.

The lead `/root` owns shared `contracts.ts` files, `src/App.tsx`, `src/App.module.css`,
`src/lab/{state,analysis,inspector}.ts`, `src/model/{board,circuit,schema,index}.ts`, the
composition root, package files, configs, integration, documentation and merging.
Freeze cross-owner APIs and fixtures in wave 0. Each row owns its listed paths and
colocated tests exclusively, subject to these lead-owned files. Cross-cutting changes
go through the owner. New paths are proposals.

| Native ID | Responsibility | Exclusive paths |
| --- | --- | --- |
| `/root/topology` · circuit_engineer | Board instances, net compilation and hierarchy, then digital scheduler | `src/board/`, `src/sim/topology/`, `src/sim/digital/` |
| `/root/review_architecture` | SPICE feasibility, worker adapter, build and license inventory | `src/engines/ngspice/`, `tools/spice/`, `docs/engines/` |
| `/root/led` · circuit_engineer | DC compatibility, RLC, semiconductors and IC electrical models | `src/sim/linear/`, `src/sim/led/`, `src/sim/devices/` |
| `/root/meter_engine` · circuit_engineer | Sources, instrument loading, probes and waveform math | `src/sim/sources/`, `src/sim/meter/` excluding shared contracts, `src/sim/measurements/` |
| `/root/electrical_qa` · circuit_engineer | Independent analytical fixtures and native reference test tooling | `tests/electrical/`, `tests/reference/`, `tools/reference/` |
| `/root/part_tools` | Registry definitions, parameter controls, variants and inspector | `src/model/registry/`, `src/ui/parts/`, `src/ui/Readings.tsx` |
| `/root/editor` | Immutable edits, module commands, run scheduler and stale-result protection | `src/editor/` excluding shared contracts, `src/lab/runs/` |
| `/root/storage` | V1 migration, V2 database, portable modules, safe import parser | `src/storage/` excluding shared contracts, `src/projects/`, `src/import/` |
| `/root/workbench` | Camera, presets, focus, framing and lighting | `src/scene/workbench/` |
| `/root/interaction` | Pointer ownership, snapping, multi-pin placement and dynamic wiring | `src/interaction/`, `src/scene/wiring/`, `src/scene/Viewport.tsx` |
| `/root/parts_3d` | Blender package, instrument and environment generation, materials | `assets/blender/`, `.cache/assets/raw/` |
| `/root/review_3d` | GLB loading, fallback, instancing, board and model state bindings | `src/scene/assets/`, `src/scene/board/`, `src/scene/parts/` |
| `/root/visual_qa` | Optimize and publish reviewed models, visual and performance checks | `tools/assets/`, `public/models/`, `tests/visual/`, `tests/performance/` |
| `/root/desktop` | Dock, source controls, analysis settings and workspace navigation | `src/ui/shell/`, `src/ui/Stage.tsx`, `src/ui/analysis/` |
| `/root/meter_ui` | DMM, scope, analyzer, instrument displays and trace rendering | `src/instruments/` |
| `/root/accessibility` | Keyboard workflows, accessible probe, trace and board controls | `src/accessibility/`, `tests/accessibility/` |
| `/root/lesson_engine` | Gallery, rule evaluator, progress and catalog validation | `src/lessons/engine/`, `src/lessons/gallery/`, `tools/catalog/` |
| `/root/experiments` | **Educational projects only**, including guides, saves and verification | Root `projects/` |
| `/root/browser_qa` | Automated interaction, migration, recovery and instrument journeys | `tests/e2e/` |
| `/root/review_dc` · circuit_engineer | **Continuous independent verification only** across numerical, UI, storage and integration work | Read-only product access. May write reproduction evidence only under `docs/verification/`. |

The verifier checks each owner's completed handoff and each integrated candidate while
others continue independent work. It independently derives expected results, inspects
user interactions, reproduces regressions and unsupported claims, then sends severity,
revision, minimal fixture, steps, expected/actual values and environment to both lead
and owner. The owner fixes and adds a regression test. The verifier reruns the original
reproduction against the fix and integration revision before closure. It never implements
features or signs off its own fixes. The lead logs actual IDs, owners, evidence, failures,
waivers and status in `docs/PROGRESS.md`. A mathematical, data loss or misleading
instrument defect blocks the affected release.

### Delivery waves after approval

| Wave | Parallel work and dependencies | Exit condition |
| --- | --- | --- |
| 0 · Contracts | Lead captures V1 golden saves and freezes typed requests, IDs, errors, registry schema, package anchors, test examples and ownership. Verifier witnesses the baseline. | Type checks and V1 gates pass. Example V1 and V2 fixtures are agreed before parallel feature edits. |
| 1 · Feasibility | Independent camera fixes, registry and schema migration, SPICE trial, independent analytical harness, asset package design and project guide specification. | Camera reproduction passes, engine decision recorded with evidence, and V1 saves load as copies. |
| 2 · Integrated DC | Generalized topology and commands, worker lifecycle, registry-driven V1 palette, bench supply, passive variants, DMM, first package export and first DC packs. | V1 parity, safe cancellation and storage, divider via registry, loaded switch and probes, fallback and first gallery walkthrough. |
| 3 · Signals | With engine gate met, implement C/L and time sources, acquisition and trigger, AC sweep, generator, scope, model validation, logic scheduler and gates on separate paths. | RC demonstration, RL and RLC comparisons, dual-channel trace, logic truth tables and worker bounds pass. |
| 4 · Essential integration | Rectifier and Zener, analyzer, reusable modules, final gallery, all input methods and independent reviews. | One verified pack per category, V1 lessons intact, model coverage matrix, browser and performance gates green. |
| 5 · Advanced increments | After essential verification, stage transistor models, amplifiers/comparators, 555, feedback memory and explicit bridges in dependency order. Multi-board and restricted imports each have separate gates. | Publish only the individual increments with complete evidence. Preserve the last passing release when a gate fails. |

Use a shared checkout for disjoint paths. If isolation is needed, use local Git
worktrees under an ignored project-local cache with explicit integration revisions,
one writer per path, and no duplicate tool downloads. Limit active agents to 20.
Schedule remaining assignments in later waves when slots are unavailable. Parallelize
light source and fixture work. Reserve 3 GiB available memory, run one heavy job at
a time (Blender, WASM compilation, full build, reference sweep or GPU profiling), and
cap Playwright at two workers, one below 5 GiB available. Serialize the benchmark.
Use project-local caches. Additional system installations need permission. No remote
publication is part of this plan.

## 10. Verification and release rules

Use the V1 commands in the [README](../README.md). Each owner runs focused tests
on a handoff. The lead runs the complete unit, electrical, model, browser, visual,
asset, performance and production gates on integrated candidates. New suites and
numerical targets below await implementation and testing.

| Check | Acceptance and failure cases |
| --- | --- |
| V1 regression | Preserve all 236 Vitest cases, 42 production workflows, four visual checks and three performance checks. Keep the V1 combined timing result and require independent orbit and wire checks. Test reload, named and parked drafts, invalid JSON, quota failure and geometry-only edits. |
| DC correctness | Retain the existing analytical tolerances. For the 5 V equal divider require 2.5 V, 2.5 mA, 6.25 mW per resistor, then 5 V and zero current with return open. Check the unbalanced bridge, permutation of branch order, reference shifts, LED threshold, source conflicts and island isolation. Require reference KCL error ≤1 nA and power imbalance ≤1 µW. |
| Independent reference | Author native reference decks independently of the production serializer. Pin simulator, model, temperature, solver options and stimulus. Record signed differences and units. Start linear DC comparisons at 1 µV or 1 nA absolute plus 10⁻⁶ relative. Keep stricter analytical leakage checks. Use analytical or alternate references as well as native ngspice when the backend shares its equations. |
| AC and transient | For R = 1 kΩ, C = 1 µF verify cutoff 159.155 Hz, gain within 0.1 dB and phase within 1°. For series RLC with 100 Ω, 10 mH and 1 µF, peak current near 1,591.55 Hz within 1%. Validate RC/RL samples and time constants within 1% of full scale or analytical time. Halving maximum step must change key metrics by <0.5% of scale. Test energy accounting, event boundaries, restart, oscillation and failure recovery. |
| Components | Test each supported model and mode at nominal, boundary and invalid values. Sweep polarity and bias. Compare nonlinear currents away from zero within 2% of the documented independent fixture or an approved absolute floor near zero. Record exceptions per model. Verify package-to-pin mapping, rotation, selection, editing and save/reopen. |
| Digital and instruments | Exhaust basic input combinations and adders. Require deterministic events within one simulation tick. Test missing power, X/Z and race conditions. Probe signed currents and voltages, trigger slopes, offset sine RMS, irregular sampling and short pulses. Require clean amplitude, RMS, period and frequency within 1%, edge time within one accepted interval. Reject incomplete windows. |
| Browser and accessibility | Chromium and Firefox, keyboard-only, mouse, touch, high DPI, two boards when enabled, projected socket IDs, rapid undo/redo, meter insertion, camera gestures and model load failures. Exercise worker crash, cancellation, late reply, disabled WebGL and context restoration. Check all desktop sizes from V1, 4.5:1 normal text contrast, focus order and accessible waveform tables. |
| Project verification | For every published pack validate version, parameters and imports, open the starter, complete each live step, force a wrong result, reset, save, reload and compare against theory. Verify unsupported packs remain hidden. Repeat whenever model or content versions change. |
| Performance | Repeat five ten-second runs at 1280×720, DPR 1, 30 parts, 20 wires and active meter. Require each orbit and wiring segment p95 ≤33.3 ms, typical DC solve <16 ms, ≤150 main draws, ≤250,000 triangles, ≤8 MiB unique GLBs, no idle rendering and no sustained resource growth over 20 load/clear cycles. Profile a second scene with scope capture and worker cancellation. Report hardware, renderer, browser, transfer times, shadow overhead, peak memory and raw timing distributions. |

For linear transient energy fixtures, integrate delivered source power and resistor
loss on the accepted time grid. Subtract the change in stored energy, summed as
½CV² and ½LI² over all reactive elements, from source work less dissipation. Require
absolute imbalance ≤1 nJ plus 0.5% of the larger of absolute source work, dissipated
energy and absolute stored energy change. Test charge, discharge and free decay.

### Risks and release evidence

- **Solver or license gate fails.** Retain the tested DC path and disable unverified
  analyses. Report the failing fixture, affected build or license question and the
  smallest next experiment. A missing essential analysis blocks the V2 release.
- **Apparent success with wrong physics.** Treat reference ambiguity, nonconvergence,
  invalid bias, undersampling and stale or synthetic readings as failures. Surface
  the cause at the part and instrument. Require independent replay after correction.
- **Data migration or resource regression.** Keep original saves intact, cap memory
  and expansion, interrupt slow jobs, test interrupted transactions, and re-open the
  same fixtures from the tagged V1 build. Never rewrite Git history to recover.
- **Feature breadth.** Track a per-model capability matrix and keep advanced work
  dormant until dependencies pass. Preserve actual failed runs and unavailable
  environments in the log. A software-renderer check cannot certify a GPU timing gate.
- **Release record.** Archive commands, hardware, engine and model versions, run IDs,
  fixtures, tolerances, seeds, errors, comparison plots and reviewer decisions. Update
  student instructions and contributor templates to match only verified capabilities.
  No public release or Git push is authorized.
