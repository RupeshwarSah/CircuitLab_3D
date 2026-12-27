# Blender models

[Package board](evidence/assets/packages.png) · [Close-up](evidence/assets/detail.png) · [Instruments](evidence/assets/instruments.png)

## Rebuild

From the repository root with project dependencies and Blender 5.0.1 installed, run

```bash
.cache/blender/blender-5.0.1-linux-x64/blender --background --factory-startup --python-exit-code 1 --python tools/blender/build.py
node tools/blender/optimize.mjs
npm test -- src/scene/assets
```

The Python generator uses the original [mesh and material helpers](../assets/blender/) and writes intermediate GLBs under `.cache/assets/v2/`. Append `-- capacitor scope` to the Blender command to also save editable snapshots in `assets/v2/source/`. These snapshots are ignored by Git. Keep source changes in the generator.

The optimizer checks Khronos validation, triangle and draw counts, and terminal positions after welding and deduplication. It writes GLBs to `public/v2/components/` and `public/v2/instruments/` and records [model metadata](../assets/v2/metadata/models.json). Existing GLBs for the workbench, multimeter, probes, switch, LED and resistor remain in `public/models/`. The wired board still uses a procedural shell and instanced sockets driven by the electrical board layout. `public/v2/environment/` is reserved for future replacements.

## Conventions

- Model in millimeters, +X toward increasing breadboard columns, +Y up, +Z from row A toward row J. The GLB uses meters. Three.js scales imported meshes by 1000.
- For mounted parts, the first terminal is the origin. Place `pin_0`, `pin_1` and so on in registry order at the registered offsets times 2.54 mm. Clockwise board turns map to negative Three.js Y rotations. Custom variants can share a compatible footprint.
- Bench devices use the center of the base as origin. The mixed-signal scope has four jacks in A+, A−, B+, B− order. Its LCD shows voltage probe connections. Click the housing in Select mode for acquisition and logic analysis. The DC supply retains the battery jack positions and displays its set voltage and signed DC output current. A missing current appears as a dash.
- These teaching models use simplified housings. Ceramic and electrolytic capacitors share a radial can. Gates and amplifiers use small carriers exposing their modeled pins. Three additional carriers share the three-terminal pitch and use distinct silkscreen markings, 555 for the astable timer, D for the flip-flop and ÷2N for the clock divider. Clearance between bodies and cable routing are visual approximations. Only occupied sockets are reserved.

## Browser check

Start Vite on port 5173 and run

```bash
PLAYWRIGHT_BROWSERS_PATH=.cache/browsers node tools/blender/verify.mjs
```

The script clicks the 3D instrument, attaches channel A to A31 and A32, closes and reopens the panel, and disconnects the channel. It imports an inspection fixture with all nineteen new package types and compares the world-space position of every GLB terminal with its socket instance. The fixture checks 50 terminals against a 0.01 mm tolerance and writes the [recorded differences](evidence/assets/alignment.json). The fixture tests positioning only. Separate unit checks cover all four rotations.
