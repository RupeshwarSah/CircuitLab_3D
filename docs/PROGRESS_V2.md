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
