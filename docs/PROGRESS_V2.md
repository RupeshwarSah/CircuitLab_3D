# CircuitLab 3D V2

## Baseline investigation

The feature branch at a2443fa differed from the v1.0.0 checkpoint (main, a6693fc)
only in PLAN_V2.md and PROGRESS.md. All twenty prior reviews were planning work.
The palette statically listed four electrical devices and wire. The workbench
clamped azimuth and polar angle. There were no additional modules to integrate.
No Vite process or listener on localhost port 5173 was found at startup.
No service worker was registered by the source. IndexedDB holds projects and drafts,
which cannot change the compiled catalogue. Personal browser profiles were untouched.

## Assignments

| Native ID | Ownership and dependencies |
| --- | --- |
| /root/camera | Workbench, Viewport, Stage camera controls, camera browser checks. Integrates the instrument bench with assets. |
| /root/catalogue | Registry definitions, references and support matrix. Supplies parameter ranges and pin offsets. |
| /root/assets | Blender pipeline, assets, scene parts and instrument bench using registry footprints. |
| /root/simulation | Custom circuit_engineer, sim, lab/analysis, analytical tests. Supplies probe data for instruments and gallery. |
| /root/library | UI parts, variants, gallery and projects using the registry and solver. |
| /root | Coordination, registry contracts, model, interaction, state, projects, subcircuits, instrument UI, app integration, independent verification and documentation. |

The five workers started concurrently. The shared contract is in src/registry/contracts.ts.
Existing battery, resistor, switch and LED records retain their serialized form.
A device record binds numeric parameters and named socket IDs to a registered model.

## First integration

- The solver, registry, multi-pin editor and storage validation are integrated. The first full test run caught a clipped voltage follower convergence failure. The simulation worker corrected it before the next run.
- The camera worker reports a pointer yaw change of 116.64° and 21.60° of vertical movement. Asset checks report 41 aligned terminals across the 16 V2 modules. The library worker produced 23 lab projects and a browser verification script.
- Lead verification against Vite measured a 1 kHz sine period of 1 ms, 2 kHz period of 500 µs, logic conversion and removal of the disconnected trace. A browser-built 1 kΩ and 100 µF network matched the 5 V step at 25, 50, 100 and 150 ms to within 5 mV. A 1 µF substitution gave a cutoff near 159.15 Hz. A saved quarter-position trimmer and its circuit gave 3.750 V before and after reload.
- The integrated tree passed both TypeScript projects, ESLint, Vite build, legacy GLB validation and 343 unit tests. Cross-browser and full visual suites are in progress.

## Stateful devices and integration checks

The same workers extended the existing modules. No nested agents were launched.

| Owner | Files and results |
| --- | --- |
| /root/camera | `src/scene/workbench`, `Viewport.tsx`, `src/ui/Stage.tsx`, `tests/visual/camera.spec.ts`, `tests/performance/observe.ts`. Retained OrbitControls. Removed the horizontal clamp, increased tilt and separated pointer gestures from clicks. |
| /root/catalogue | `src/registry`, `tests/e2e/registry.spec.ts`, [catalogue](CATALOGUE.md). Defined 23 model records, including 19 new ones. |
| /root/assets | `src/scene/parts`, `src/scene/assets`, `tools/blender`, `assets/v2`, `public/v2`. Used local Blender 5.0.1 for 19 modules and two bench instrument GLBs. Retained the V1 procedural board and existing bench, meter and probe models. |
| /root/simulation | `src/sim`, `src/lab/analysis.ts`, [solver notes](SOLVER_V2.md). Extended the existing solver with sampled state, nonlinear iteration, complex AC sweeps and diagnostics. |
| /root/library | `src/ui/parts`, `src/gallery`, `projects`. Catalogue, variants, inspector, gallery and 26 saved projects. |
| /root | `src/model`, `src/editor`, `src/interaction`, `src/lab`, `src/App.tsx`, shell, `src/projects`, `src/instruments`, gallery guide, model-card reader and `tests/e2e/signal.spec.ts`. Integrated the five streams and maintained the local test servers. |

### Independent evidence

- Lead reran the Blender [browser fixture](../tools/blender/verify.mjs). All 50 registered GLB pins matched rendered sockets. Maximum measured error was below 0.000007 mm. See [alignment data](evidence/assets/alignment.json), [models](evidence/assets/packages.png) and [instruments](evidence/assets/instruments.png).
- Lead opened all 26 projects with [the gallery verifier](../projects/verify.mjs), connected the suggested probes and compared 48 displayed measurements with predictions. [Recorded values](../projects/evidence/readings.json) include the three additional clocked and timing projects. The 555 has an intentionally unstable DC state, so the test checks its scope output.
- The gallery RC test measured 3.1583 V at 100 ms versus 3.1606 V analytically. Fixed-step integration accounts for the difference. The low-pass gain at 159.15494 Hz was −3.0103 dB with −45° phase. The high-pass phase at the same frequency was +45°.
- A preliminary visual and functional run was interrupted before completion. A separate regression pass against the first production build completed 54 Chromium and Firefox tests, including replaying saved projects, insertion and undo. The full suite below includes the final catalogue, NMOS import, project shortcuts and camera checks.

### Scope and limits

The [support matrix](CATALOGUE.md) distinguishes ideal, simplified, experimental and unsupported devices. The bench has one bb830. Reusable subcircuits flatten into editable project copies. Custom labels preserve electrical roles and reusable meshes must match the footprint. Only a single numeric level-one NMOS card with explicit VTO and KP can be mapped. There is no deck interpreter. Commercial component files, proprietary assets and third-party simulation binaries were not used.

### Final integration

The camera and electrical contracts remained stable while the same catalogue, simulation, library and asset workers added the three stateful modules. The lead connected the gallery to the Experiments dialog and added live probe shortcuts, validated subcircuit inserts, restricted numeric NMOS parameter mapping and further regression tests.

| Browser workflow | Observed result |
| --- | --- |
| [Catalogue placement](evidence/catalogue.png) | Search by family or part number, then add and inspect all 23 parts. This layout is deliberately unwired, so floating nodes are expected. |
| [Custom trimmer](evidence/variant.png) and [reload](evidence/saved.png) | Custom tap label and 25% setting persisted. A 5 V divider measured 3.750 V. Reusable circuit copies reject overlaps and undo in one step. |
| [Function generator](evidence/sine.png) | 1 kHz and 2 kHz measurements, falling-edge trigger, sampled logic levels and cleared traces after disconnect. |
| [RC acquisition](evidence/charging.png) and [linear sweep](evidence/low-pass.png) | Channel A measures capacitor voltage. Channel B measures resistor current during charging. The sweep displays logarithmic gain and phase. |
| [555 timer](evidence/astable.png) | Output period 2.105 ms at 1 ms/div. The capacitor crosses ⅓ and ⅔ of 5 V. The ideal period is about 2.08 ms before discharge resistance and discrete sampling. |
| [Gallery](../projects/evidence/gallery.jpg) | Editable copies across five course categories. Automatic guide connections checked for DC, AC and timer output. |
| [Camera](evidence/camera/README.md) | Pointer drag, selection, rotation, focus, movement, jumper placement across a camera change and five view presets. |
| [NMOS card](../src/ui/parts/modelCard.ts) | A 5 V gate and drain with VTO = 2 V and KP = 0.001 A/V² gave 4.5 mA. Only a single numeric mapping is accepted. |

See [browser acceptance tests](../tests/e2e/signal.spec.ts), [component coverage](../tests/e2e/registry.spec.ts), [asset reproduction](ASSETS_V2.md) and [project verification](../projects/README.md). Set LAB_EVIDENCE=1 for signal captures or LAB_CAPTURE=1 for camera captures. The local Vite development server uses http://127.0.0.1:5173/ from this feature checkout. The separate port 5174 is for testing a production build.

## Verification of the integrated checkout

Local implementation commits are 3c950d9 (worker configuration and contracts), 418915a (initial integrated V2) and 5ab2179 (stateful modules and guide tools). At this checkpoint both the V1 tag and main resolved to a6693fc.

| Check | Lead result |
| --- | --- |
| Strict TypeScript, ESLint, production build | Both TypeScript projects passed. No lint warnings. Vite built the production bundle. |
| Vitest | 391 tests passed across 41 files, including 9 additional rail translation, terminal ordering and import checks. |
| [Playwright results](evidence/browser.md) | All 65 passed. 30 Chromium, 30 Firefox and 5 visual checks. Layouts checked at 1024×768, 1280×720 and 1920×1080. |
| Browser pointer test | Yaw changed from −10° to 106.64° and polar angle from 32° to 53.60°. All 20 jumper terminals stayed attached across the preset changes. |
| Geometry | Seven legacy assets passed the V1 checker. Direct glTF validation reported zero errors or warnings for all 21 new files. |
| [Live startup](evidence/startup.png) and [search](evidence/search.png) | After restarting Vite, Chromium loaded the development App module and read 23 models and 26 gallery entries. No registered service workers or uncaught page errors. The V1 starter retained +2.130 V. |
| Hardware performance | 3 checks passed on Intel UHD Graphics. The populated scene used 118 main-pass draws and 111,264 triangles. Combined orbit and wiring p95 ranged from 19.1 to 32.0 ms over five runs. Wiring alone peaked at 33.4 ms. Geometry and texture counts passed the 20-cycle load and clear check. |

The full 65-case run used 5ab2179. Final review found that a long parameter list could push placement controls below the fold. Commit cfaa616 keeps the dialog actions visible. The final build, type checks, lint and 391 unit tests passed again. Eight targeted development-browser checks passed, followed by both new laptop layout checks on the rebuilt production bundle. The live development server was independently checked at cfaa616. Only documentation and captures changed afterward.

## Publication checks

The same five workers reviewed controls, component support, assets, simulation and project storage for the README. The lead checked the release independently from a fresh local clone of 62888cd. The application source and dependency lockfile are unchanged.

- Node.js 24.24.0 and npm 11.21.3 installed the locked dependencies. Both TypeScript configurations, lint, 391 Vitest tests, the seven original GLB checks and the production build passed.
- Playwright ran against the production preview on port 4173. All 31 workflows passed in both Chromium and Firefox. Five visual and rendering checks passed, including the camera and wire alignment test.
- Three performance checks passed on Intel UHD Graphics. The combined orbit and wiring frame time was 27.1–32.6 ms at the 95th percentile across five runs. The slowest wiring-only run reached 49 ms at the 95th percentile. Resource counts passed the 20-cycle load and clear check.
- The separate Chromium checks reproduced 48 measurements across 26 gallery circuits. The development server alignment fixture verified 50 terminals across 19 packages. Maximum positional error was below 0.000007 mm.
- The [README walkthroughs](../README.md#example-circuits) were built on blank boards. The divider measured +2.500 V and +2.500 mA. At 20 ms/div the charging capacitor reached 3.1597 V at 100 ms. The gallery uses 50 ms/div, which explains the slightly different reading above. The low-pass sweep marked 159.15 Hz. The [screenshots](screenshots/) came from the production preview.
