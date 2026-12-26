# CircuitLab 3D research findings

CircuitLab 3D is a proposed browser-based electronics lab where users place components on a 3D breadboard, connect wires and inspect simulated voltages and currents. This document consolidates five research investigations. All capabilities and technology choices below are proposals. Implementation and testing have yet to begin.

## Proposed circuit support

The first release should solve steady-state, linear DC circuits. The electrical model needs resistors with finite positive resistance, ideal DC voltage sources (including batteries), ideal jumpers and two-state switches.

| Configuration | Expected behavior |
| --- | --- |
| Battery and resistor in a closed loop | Calculate the voltage drop and loop current using Ohm's law. |
| Series resistors and voltage dividers | Report the same current through each series element and the voltage at each junction. |
| Parallel branches and mixed resistor networks | Solve node voltages and individual branch currents, including networks that cannot be reduced by simple series or parallel combinations. |
| Open switch or broken connection | Remove the connection. Current through the open path is zero. Other complete paths can still conduct. |
| Closed switch or jumper | Merge its endpoints into one electrical node. A redundant jumper leaves the electrical result unchanged. |
| Electrically isolated circuits on one board | Solve each independently with its own voltage reference. A voltage measured between isolated circuits is undefined. |
| Multiple ideal DC sources | Solve when the constraints are consistent and independent. Flag conflicting voltages and redundant source loops separately. |
| Short across a nonzero ideal voltage source | Identify the short and withhold invalid readings for the affected circuit. The ideal model cannot predict a finite fault current. |

Defer nonlinear devices such as LEDs until the linear solver passes its reference tests. AC analysis, transient behavior and individual currents through ideal jumpers are outside the proposed first release. Merging jumper endpoints removes the information needed to distinguish currents through parallel ideal wires.

## Architecture and technology stack

Use **one versioned circuit document** as the source of truth for both rendering and simulation. Store the board layout identifier, stable component and hole IDs, component values, pin assignments, switch states and wire endpoints. Keep visual wire bends separate from electrical endpoints. Keep hover, selection and unfinished previews outside the saved circuit.

| Technology | Proposed role |
| --- | --- |
| [Vite, React and TypeScript](https://vite.dev/guide/) | Build the browser app, controls and instrument panels. Share typed circuit data across modules. |
| [Three.js and WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html) | Render the viewport. Check WebGL 2 availability at startup and explain any compatibility issue. |
| [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) | Handle mouse, touch and pen input through a common interaction model. |
| TypeScript DC solver | Keep electrical calculations independent of React, the browser DOM and the 3D scene so they can be tested in isolation. |
| [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) | Move solving off the main thread if profiling shows interaction delays. Account for message overhead. |
| [Vitest](https://vitest.dev/api/expect.html) and [Playwright](https://playwright.dev/docs/emulation) | Verify numerical results, connectivity and browser interactions. |

### How an edit reaches the display

1. The interaction layer validates the proposed edit against the board layout and commits it as one undoable change.
2. The renderer derives the visible board, components and wires from the document. The electrical engine independently derives a netlist, which describes the components and the electrical nodes their pins connect to.
3. An electrical edit triggers a new solve. Camera movement and changes to wire bends only require redrawing the scene.
4. The display maps measurements and diagnostics back to stable component and hole IDs. If solving becomes asynchronous, discard results from older circuit revisions.

## Breadboard and rendering

Generate socket positions and internal electrical connections from a shared board layout. A hole has a stable ID, a position and a membership in a conductive strip or rail segment.

- Use 2.54 mm terminal pitch and groups of five connected holes on each side of the center trench. Keep opposite sides isolated.
- Describe power rails as explicit segments so boards with split rails behave correctly. Printed polarity markings do not energize a rail.
- Batch repeated sockets with [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html). Maintain a mapping from each rendered instance index to its hole ID and refresh it after scene rebuilds.
- Use [Raycaster](https://threejs.org/docs/pages/Raycaster.html) for component selection. For placement, intersect the pointer ray with the board plane and snap only within a bounded distance of a valid socket. Offer a top-down view when components obscure holes.
- [Render on demand](https://threejs.org/manual/pages/rendering-on-demand.html) when the circuit, selection, preview, viewport or camera changes.

Board references include [SparkFun's breadboard guide](https://learn.sparkfun.com/tutorials/how-to-use-a-breadboard/all) and [Adafruit's examples of split rails](https://learn.adafruit.com/breadboards-for-beginners/other-breadboard-sizes).

## Placement and wiring

Show a translucent component preview and highlight the candidate hole and its connected strip. Recheck every pin after movement or rotation. Reject the entire placement if any pin lands in a gap, outside the board or in an occupied hole.

Use two clicks or taps to connect a wire. Only its endpoint hole IDs determine connectivity. Crossing wires remain electrically separate. Warn about redundant connections and shorted supplies.

Separate camera gestures from editing. Cancel unfinished gestures on pointer cancellation or Escape. Support keyboard navigation and Enter to confirm, provide text alongside color feedback and keep a [single-pointer alternative to dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

## DC simulation algorithm

Use [modified nodal analysis (MNA)](https://qucs.github.io/tech/node14.html) to solve for node voltages and ideal voltage-source currents together.

1. Merge internal breadboard contacts, jumpers and closed switches into electrical nodes. Rebuild connectivity after topology edits so removing a wire can split a node.
2. Identify independent circuits. Choose one reference node per circuit, preferably a battery's negative terminal. Flag measurements that lack a shared reference.
3. Check for shorted sources and loops of ideal voltage sources. Contradictory constraints have no solution. Redundant constraints can leave source currents indeterminate. See the [ngspice manual on circuit topology](https://ngspice.sourceforge.io/docs/ngspice-46-manual.pdf#page=49).
4. Assemble the current-balance equations using resistor conductances and add the voltage constraints for each ideal source. Start with a dense linear solver using partial pivoting for small circuits.
5. Derive resistor currents from voltage differences divided by resistance. Report singular or unreliable solutions as diagnostics and clear stale readings.

## Verification and implementation risks

Use a **5 V supply and two 1 kΩ resistors in series** as the first end-to-end fixture. With battery negative at 0 V, expect a 2.5 V midpoint and 2.5 mA through each resistor. Open the loop and verify zero current. Restore it with undo and verify the original readings again after saving and reloading.

| Risk | Verification or mitigation |
| --- | --- |
| Incorrect breadboard connectivity | Unit-test five-hole groups, trench isolation, split rails, bypasses and node splitting after jumper removal. |
| Plausible but incorrect readings | Check current conservation and power balance. Use explicit tolerances in volts and amperes. [Vitest's default decimal precision](https://vitest.dev/api/expect.html#tobecloseto) can accept zero for an expected 0.0025 A. |
| Invalid circuits showing old results | Test shorted sources, conflicting and redundant source loops, disconnected references and rapid edits while a solve is pending. |
| Wrong hole selected after rendering changes | Verify the selected hole ID, resulting connectivity and meter reading after a scene rebuild, zoom, resize and camera rotation. |
| Camera gestures accidentally committing edits | Exercise drag cancellation, two-tap wiring, keyboard placement and undo with Playwright, including touch and high-DPI emulation. |
| GPU-dependent visual test failures | Run [visual comparisons](https://playwright.dev/docs/test-snapshots) in a consistent rendering environment. Assert electrical behavior separately. |

## Research contributors

| Native Codex agent identifier | Investigation |
| --- | --- |
| `/root/architecture` | Architecture, technology stack and document ownership |
| `/root/dc_simulation` | DC algorithms, topology constraints and numerical checks |
| `/root/rendering` | Three.js rendering, picking and breadboard geometry |
| `/root/interaction` | Placement, wiring, gesture handling and accessibility |
| `/root/testing` | Test strategy, reference fixtures and integration risks |
