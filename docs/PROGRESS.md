# CircuitLab 3D progress

See [V2 implementation and verification](PROGRESS_V2.md) for the current feature branch. The entries below are historical.

## 2026-12-26 — V2 planning, awaiting approval

The lead `/root` created the first local commit on `main`,
`a6693fcf4bfd585fcfb8524825d69a74893adca6`, and verified the annotated `v1.0.0`
tag resolves to it. Planning continued on `feature/advanced-electronics-lab`.
No remotes were configured. [PLAN_V2.md](PLAN_V2.md) is a proposal. V2 implementation,
engine compilation, new dependencies, data conversion and project packs have not started.

The lead inspected the V1 build in Chromium at 1440×900. Measured yaw stopped at
−83.1° on two successive right drags. An upward drag stopped at 60.2° polar.
Top and Fit restored their preset directions. The starter stayed at +2.130 V with
no undo entry. These observations agree with the clamps in the current camera rig.
The engine comparison used upstream documentation. No SPICE runtime or license
combination has been validated in this project.

### V2 planning reviews

All 20 native agents below returned read-only findings. The
[assignment table](PLAN_V2.md#9-native-agent-assignments-and-dependencies) defines future
ownership. These reviews provide planning evidence only.

| Native ID | Completed review and recommendation |
| --- | --- |
| `/root/workbench` | Camera limits, target bounds, damping and focus. Separate presets from fit and preserve cursor zoom. |
| `/root/interaction` | Pointer arbitration and loose-wire updates. Use per-board transforms and reusable geometry. |
| `/root/topology` | Scope contacts to instances and preserve meter orientation through hierarchical expansion. |
| `/root/review_architecture` | Compare extended TypeScript with a gated ngspice worker and audit linked modules. |
| `/root/led` | Define device approximation levels and tests for semiconductor and IC behavior. |
| `/root/meter_engine` | Use accepted timestamps, weighted RMS and explicit validity windows. |
| `/root/part_tools` | Consolidate duplicate defaults and derive inspector controls from definitions. |
| `/root/editor` | Assign run IDs at dispatch and reject stale replies after electrical edits. |
| `/root/storage` | Preserve V1 stores and drafts, validate all embedded dependencies and migrate copies. |
| `/root/parts_3d` | Share footprint offsets and named pivots across Blender and the runtime. |
| `/root/review_3d` | Verify actual lead tips, fallback picking and batched instance IDs. |
| `/root/visual_qa` | Separate wire and orbit timing gates and serialize memory-heavy jobs. |
| `/root/desktop` | Keep the central viewport and add a resizable analysis panel. |
| `/root/meter_ui` | Bind dual-channel traces and logic states to bounded simulation buffers. |
| `/root/accessibility` | Separate keyboard focus and hover, add keyboard pan and accessible connectivity lists. |
| `/root/lesson_engine` | Validate data-only lesson rules and require fresh measurements. |
| `/root/experiments` | Educational projects only. Define portable packs, analytical values and publication evidence. |
| `/root/electrical_qa` | Design independent reference fixtures and tolerances for automated testing. |
| `/root/browser_qa` | Extend browser coverage to migration, cancelled edits, meter faults and context restoration. |
| `/root/review_dc` | Continuous independent verification only. Define adversarial numerical, UI and regression gates and independent fix checks. |

The final plan review by `/root/review_architecture` identified an ambiguous module
expansion limit and a missing owner for the board schema. The revised plan exempts
flat V1 saves from module limits, requires a 257-part migration fixture and assigns
the shared board contracts to the lead. `/root/review_dc` checked the analytical
examples and recommended explicit sweep resolution, energy accounting, stable RMS
and deterministic digital event rules. The lead incorporated these checks and
verified the 20-ID roster, local links and table structure. The examples are
analytical expectations. No V2 software or laboratory project has been built.

## 2026-12-26 — V1 checkpoint

The lead `/root` inspected the original uncommitted checkout on `main`, its agent
configuration, the lockfile, source, tests and documentation. No prior commits, tags,
other branches or remotes existed. The checkpoint preserves the application sources,
Blender recipes, agent definitions, tests, original plan and optimized models.
The staged binary inventory comprises seven GLBs and the README screenshot.
Credential-pattern and path checks found no credentials.

Rechecked on Node 24.24.0 and npm 11.21.3. Strict TypeScript, ESLint, 236 Vitest tests
in 31 files, validation of seven GLBs and the production build passed. The running local
preview matched the new build. All 42 Chromium and Firefox workflows and all four
visual checks passed. All three performance checks passed, including 20 load and clear
cycles. The suite used the hardware and scene described below.
The five combined orbit and wire p95 values were 31.8, 29.7, 30.7, 18.6 and 22.4 ms.
Individual wiring segments reached 49.5 ms p95. The combined 33.3 ms limit passed,
but wire movement can still be less smooth than orbiting. Camera controls remain bounded.

## 2026-12-26 — Implementation

All phases authorized. The lead reused the 20 planning agents as implementation owners
and independent reviewers. They worked concurrently in separate paths in one checkout.
No worktree was needed. The [plan](PLAN.md) lists their primary file boundaries.

| Native agent ID | Delivered work or review responsibility |
| --- | --- |
| `/root/review_architecture` | Shared document and footprint validation, then independent integration review |
| `/root/topology` | 830-hole layout, netlist builder, then dynamic cables and instanced jumper tips in `src/scene/wiring/` |
| `/root/review_dc` | Linear solver, source constraints, residual checks and independent electrical review |
| `/root/led` | LED state iteration, glow and overcurrent behavior after linear fixture checks |
| `/root/meter_engine` | DC measurement algorithms and temporary series connections |
| `/root/electrical_qa` | Independent analytical fixtures, then state and measurement regression tests |
| `/root/workbench` | Blender materials, R3F lighting, camera and viewport framing |
| `/root/review_3d` | Instanced procedural board, local GLB loader, fallbacks, state bindings and batching |
| `/root/parts_3d` | Blender Python generators for all seven models |
| `/root/interaction` | Socket snapping, previews, placement, rotation and move validation |
| `/root/editor` | Immutable commands and history, then project transitions and recovery in `src/projects/` |
| `/root/desktop` | Responsive desktop frame, header, panels, status and history controls |
| `/root/part_tools` | Illustrated palette, inspector, value and color controls |
| `/root/meter_ui` | Meter readout, lead controls and live LCD texture |
| `/root/storage` | IndexedDB snapshots, JSON import/export and library UI |
| `/root/accessibility` | Keyboard navigation, socket picker and accessibility tests |
| `/root/lesson_engine` | Lesson picker, live evaluation, hints and progress |
| `/root/experiments` | Five experiments, 11 objectives, fixtures and validation |
| `/root/browser_qa` | Independent Playwright workflows, fallback and high-DPI picking checks |
| `/root/visual_qa` | GLB optimization, manifest, source comparison, desktop and performance tests |

The lead `/root` owns the integrated application, demo, state transitions, electrical
orchestration, physical layout and scene picking, shared configuration and verification.
The five custom circuit engineers are topology, review_dc, led, meter_engine and electrical_qa.
After storage handoff, the editor owner also shared project ID generation with imports.

### Integration checks

- Verified the official Blender 5.0.1 Linux archive with its SHA-256 manifest and installed
  it in the ignored project cache. The first production resistor loaded with maximum pin
  spacing error below 0.000001 mm across four orientations. All seven GLBs passed the
  validator, deterministic source rebuild and fixed-camera comparisons.
- The first integrated Vitest pass ran 226 tests. Independent checks covered real divider
  creation, switch behavior, source errors, bridge balance, LED limits and live meter use.
  A regression test caught an invalid-current message changing after a visual wire edit.
  Reusing the original measurement fixed it.
- The first populated benchmark measured 160 main-pass draw calls against a budget of
  150. Batching resistors and switches brought that to 109. The final scene with eight
  active LED halos uses 117.

### Independent review and fixes

- `/root/review_architecture` reproduced a delayed save that could associate lesson
  contents with a parked free build. `/root/editor` guarded workspace transitions and
  late import and recovery results. A regression test covers the original race.
- Both reviewers found a spurious 0 V in the inspector for a shorted supply. Failed
  islands now suppress readings. The lead also fixed pointer cancellation on Escape and
  warning ordering so a redundant source cannot mask an LED overload.
- `/root/review_dc` checked 1,232 signed insertion and removal cases across 154 circuits,
  plus fault isolation, resistance, conflicting supplies and undo. `/root/electrical_qa`
  independently exercised the analytical fixtures and complete editor-to-meter paths.
- Browser QA identified a stale discard prompt expectation and an interruption during
  live development. The corrected workflows passed against the production preview.
  Vite now ignores generated trace HTML so testing cannot cause a development reload.

### Performance measurements

The production benchmark uses 30 components, 20 jumpers, two supplies, the instrument
and 830 sockets at 1280×720, DPR 1. The host is a Core i5-13500HX with Intel UHD
Graphics (Mesa, OpenGL ES 3.2), running Chromium 161.0.8219.4 via ANGLE.

| Measurement | Result |
| --- | --- |
| Netlist, DC solve and voltage reading, 101 samples in Node 24.24.0 | Median 0.223 ms, p95 0.319 ms |
| Main pass | 117 calls, 107,562 triangles |
| Shadow refresh | 93 calls, 86,236 triangles. Static shadows are reused during orbit. |
| Idle after settling | No extra frames over two seconds |
| 20 import and clear cycles | No sustained growth in geometry or texture counts |
| Five 10-second orbit and wire runs | Median 16.7 ms in each run. Combined p95 per run was 17.2, 17.1, 27.6, 32.2 and 32.1 ms. |

The first software-only SwiftShader run missed the 33.3 ms p95 budget, with results
from 202.9 to 281 ms. With the GPU enabled, a separate profile exposed discontinuous
wire previews between valid sockets. The loose end now follows the pointer through
the gaps while snapping and validation still require a real socket. All five GPU runs
met the original budget after this change. Software rendering remains a limitation.

### Release verification

| Check | Result |
| --- | --- |
| Strict TypeScript and ESLint | Passed for the core and application, no lint warnings |
| Vitest | 236 tests in 31 files passed, including analytical DC examples and regressions |
| Production build | Passed with Vite 8.4.6. The build includes models and fonts and needs no Blender installation. |
| Development server | Four startup and physical switch checks passed across Chromium and Firefox. |
| Production Playwright workflows | All 42 passed, 21 each in Chromium and Firefox. No skips or retries. |
| GLB delivery | All seven files passed Khronos checks without warnings or errors. Total 781,860 bytes. All seven matched the source renders in Chromium. |
| Chromium visual checks | Four passed. Verified 830 visible socket projections, canvas contrast and controls at 1024×768, 1280×720 and 1920×1080, plus the populated scene. |
| Hardware performance | All three checks passed, including the full resource cycle and timing runs above. |

Both browsers completed all five lessons, measured the divider with only a keyboard
and with only a pointer, opened and restored the return path, and verified fault
isolation. The same 2.500 V and 2.500 mA readings survived missing and malformed GLBs.
High-DPI touch checks included camera changes, rejecting the gap between strips,
cancelling the unfinished wire, bridging the strips and undo. Storage checks covered
named projects, reload, recovery, valid transfers and preservation after invalid imports.

Additional Chromium spot checks found a minimum computed text contrast of 7.08 to 1
for sampled enabled text in the starter, resistor inspector, experiment picker, divider
and help views. This check excluded disabled controls and canvas lettering. It does
not constitute a complete accessibility audit.

The [README](../README.md) contains startup and asset reproduction instructions,
a [workbench screenshot](workbench.png), the divider walkthrough and model limitations.
The simulation covers steady-state DC with ideal sources and a simplified red LED.
Storage is browser-local. Use JSON export for transfers or backups.
React Three Fiber 9.8.2 creates a Three.js `Clock` internally. Three.js reports
a deprecation warning on canvas creation. The tested renderer and controls work
with the installed versions.

## Earlier milestones

The remaining entries describe the project at the time of each review.

### 2026-12-26 — Hybrid asset workflow review

The lead updated the [asset strategy and acceptance criteria](PLAN.md#hybrid-3d-asset-workflow).
Four specialists from the existing 20-agent roster reviewed their future responsibilities
independently. All five reviews below were read-only.

| Native agent ID | Review and future responsibility |
| --- | --- |
| `/root/parts_3d` | Blender Python model generation, export scale and pin anchors |
| `/root/workbench` | Blender materials, texture channels and runtime appearance |
| `/root/visual_qa` | GLB optimization, validation, delivery and performance limits |
| `/root/review_3d` | Three.js and R3F loading, instance reuse, transforms and fallbacks |
| `/root/review_dc` | Custom circuit engineer review of electrical independence |

The lead loaded synthetic in-memory GLBs through Three.js 0.184.0 and the `three-stdlib`
loader used by Drei 10.7.9. R3F 9.8.2 resolved named anchors and a material. All 24
placement checks passed across two loaders, three spacings (2.54, 5.08 and 10.16 mm)
and four quarter-turn orientations. This was a one-off compatibility check.

Lint, strict type checks, all three Vitest tests and the production build passed.
Checksums confirmed the application, test sources, configuration, dependencies and
electrical and meter plan sections were unchanged.

Blender was absent and unnecessary for this documentation review. Ubuntu installation
is authorized when asset production starts. No application features or asset files were
created. Actual Blender export, rendering, fallback behavior and performance budgets
remain untested. Phase 1 begins with a scripted resistor export after approval.

### 2026-12-26 — Phase 0 complete

The [approved plan](PLAN.md) defines release criteria and ownership for later phases.
Phase 0 covers setup, a minimal React mount, shared types and test infrastructure.
Individual features have not started. No open foundation blockers.

#### Planning and setup assignments

All 20 native subagents completed planning reviews. Only the four rows with setup work
received implementation assignments for Phase 0. The lead integrated their changes.

| Native agent ID | Planning responsibility | Phase 0 work |
| --- | --- | --- |
| `/root/review_architecture` | Domain and validation | Board and circuit types, integration review |
| `/root/topology` | Layout and connectivity | Planning only |
| `/root/review_dc` | Linear electrical engine | Netlist, diagnostics, solve signatures and results |
| `/root/led` | LED modeling | Planning only |
| `/root/meter_engine` | Measurement algorithms | Meter state, results and measurement signature |
| `/root/electrical_qa` | Analytical verification | Planning only |
| `/root/workbench` | Viewport, lighting and camera | Planning only |
| `/root/review_3d` | Breadboard rendering | Planning only |
| `/root/parts_3d` | Component geometry | Planning only |
| `/root/interaction` | Picking and gestures | Planning only |
| `/root/editor` | Editor and history | Planning only |
| `/root/desktop` | Desktop layout | Planning only |
| `/root/part_tools` | Palette and inspector | Planning only |
| `/root/meter_ui` | Instrument and probe UX | Planning only |
| `/root/storage` | Local projects | Planning only |
| `/root/accessibility` | Accessible interaction | Planning only |
| `/root/lesson_engine` | Lesson evaluation | Planning only |
| `/root/experiments` | Experiment design | Planning only |
| `/root/browser_qa` | End-to-end verification | Browser startup smoke test |
| `/root/visual_qa` | Visual quality and performance | Planning only |

The two electrical setup assignments used the custom `circuit_engineer` role.
The lead (`/root`) handled documentation, package setup, TypeScript and lint boundaries,
the shell, editor, experiment and save contracts, interface integration, test configuration,
unit and layout checks, and production verification.

#### Verification results

Tested with Node 24.24.0 and npm 11.21.3. Registry, browser downloads and loopback
server access required sandbox escalation. Dependencies and test browsers are project-local.

| Check | Observed result |
| --- | --- |
| Dependency graph and lockfile | `npm ls --all` and offline `npm ci --dry-run` passed |
| Strict types | Core and full-project checks passed, including compile-time contract assertions |
| ESLint | Passed with zero warnings |
| Vitest | 3 passed across Node and jsdom |
| Playwright startup | 2 passed across Chromium and Firefox |
| Layout smoke checks | 3 passed at 1024×768, 1280×720 and 1920×1080 in Chromium |
| Vite production build | Passed, emitted HTML, CSS and JS in `dist/` |
| Production preview | Chromium 161 and Firefox 162 loaded the built JS and heading without uncaught errors. Both created a WebGL 2 context. |

The visual checks cover the empty shell's dimensions and heading visibility. WebGL 2
context creation checks browser capability only. No 3D scene, circuit behavior, solver
accuracy, UI screenshots or performance benchmarks have been verified.

### 2026-12-26 — Independent reviews of [RESEARCH.md](RESEARCH.md)

All three reviewers ran concurrently. The native agent registry showed all three running together and later confirmed that each completed.

| Native agent ID | Assignment | Recommendations |
| --- | --- | --- |
| `/root/review_dc` | Custom `circuit_engineer` | Distinguish conflicting sources from redundant ones, specify which switch readings are defined, and check the divider with its return open. |
| `/root/review_3d` | Dynamically assigned 3D graphics specialist | Snap in board coordinates within half the socket pitch, preserve hole IDs across scene rebuilds, and validate every pin before committing a placement. |
| `/root/review_architecture` | Dynamically assigned architecture reviewer | Give each electrical revision a fresh solve ID, share validation between edits and imports, and isolate diagnostics by circuit. |

#### Verification

- The session loaded the project instructions in `AGENTS.md`. The project configuration enables agents and sets `max_concurrent_threads_per_session = 20`. The custom role launched successfully.
- The circuit engineer checked the 5 V divider with two 1 kΩ resistors analytically. The midpoint is 2.5 V, current is 2.5 mA, and each resistor dissipates 6.25 mW. Opening the return below the lower resistor raises the midpoint to 5 V relative to supply negative and drops current to zero.
- This was a research review only. No application code was written. No application tests or builds were run.
