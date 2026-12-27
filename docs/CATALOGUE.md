# Component catalogue and simulation support

The [runtime registry](../src/registry/index.ts) defines the parts available for placement. This matrix describes model fidelity. [Verification results](PROGRESS_V2.md) track browser coverage separately. Search aliases such as 2N3904 identify a teaching model of the same family. **Follow the displayed pin sequence in the lab.** It can differ from the manufacturer's package, especially for transistors, op-amps and gates.

## Selection and evidence

Labcenter documents [passives, semiconductor models, CMOS/TTL parts and virtual instruments](https://www.labcenter.com/peripherals/), [interactive switches and displays](https://www.labcenter.com/simulation/), [oscilloscope scales, channels and trigger operation](https://www.labcenter.com/blog/sim-scope-controls/) and [graph-based analyses](https://www.labcenter.com/advancedsim/). These informed the priorities below. CircuitLab uses original geometry and local equations. No Proteus files or third-party simulation models are distributed.

The [ngspice manual](https://ngspice.sourceforge.io/docs/ngspice-manual.pdf) describes fuller models and analysis conventions. [MIT's RC filter demonstration](https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/b6bc10372b60f151e845da69f106cb3d_demo_20.pdf) illustrates the gain and phase measurements. For 1 kΩ and 1 µF, the low-pass response is 1/(1+jωRC), giving −3.0103 dB and −45° at 159.155 Hz. With 100 µF the time constant is 0.1 s and the initially discharged capacitor reaches 63.21% of a DC step after one time constant.

## How to read the matrix

- **Full** means the complete ideal element described here. **Simplified** means a reduced device law or a shared physical model. **Experimental** marks active approximations sensitive to bias, feedback or step size. **Unsupported** parts are listed separately and have no solver entry.
- D is a DC operating point, T is a time-domain solution and A is a linear AC sweep with a unit excitation at the selected source. The sweep sets all other independent source voltages to zero. Nonlinear parts in that circuit disable the AC sweep.
- Dimensions are approximate lab body sizes in mm, excluding leads. Fixed sockets are one 2.54 mm pitch apart unless the table specifies a different span. Count and pin order run left to right before rotation. Pin 1 is the anchor. Turning a device 90° along one breadboard strip can electrically join its pins.
- Limits are catalogue input ranges for simulation, **never physical ratings**. V1 project readers retain their previous numeric rules. Defaults and available choices are in the registry. Very large ratios and unsuitable time steps can still produce numerical errors or inaccurate measurements.

## P1 · Passive parts, sources and diodes

| Family and example | Lab package and pins | Parameters and electrical law | Modes and experiment |
| --- | --- | --- | --- |
| Resistor / variable resistor, CFR25 | Axial Ø2.36 × 6.36, 2 A B spanning 4 pitches | 1 mΩ–1 TΩ. I = V/R. Edit R for a two-terminal rheostat | Full DTA. Ohm's law, bridges |
| Potentiometer, [3296W](https://bourns.com/docs/Product-Datasheets/3296.pdf) | Trimmer 7 × 5 × 5, 3 A W B | R = 1 Ω–1 GΩ, position p = 0–1 from A. Two resistors pR and (1−p)R, each at least 10 µΩ | Simplified DTA. Loaded divider |
| Ceramic / electrolytic capacitor, [C315](https://search.kemet.com/component-documentation/download/specsheet/C315C220J5G5TA), [radial aluminium](https://industrial.panasonic.com/content/data/CP/PDF/S_Alm_A_cap_catalog_e.pdf) | Shared radial can Ø5 × 8, 2 A+ B− | 1 pF–10 F, initial −1000 to +1000 V. DC open, I = C dV/dt, Y = jωC. No ESR, leakage or polarity enforcement | Simplified DTA. Charging, discharging, filters |
| Inductor, [78F family](https://www.bourns.com/docs/technical-documents/featured-product-bulletins/Bourns_IC1120_77F_78F_FPB.pdf) | Drum Ø6.5 × 5, 2 A B spanning 2 pitches | 1 nH–1000 H, initial −100 to +100 A. DC short, V = L dI/dt, Z = jωL | Full DTA. RL step, RLC resonance |
| Latching SPST switch | 6.2 × 3.9 × 7.6, 2 A B spanning 2 pitches | Open or closed. A closed switch merges the two nets. State remains fixed throughout one acquisition | Full DTA. Continuity |
| Adjustable DC source | Bench supply 47 × 26 × 18, 2 freely placed + − leads | −1000 to +1000 V, ideal source without current limiting | Full DTA. Superposition |
| AC voltage source | Module 9 × 7 × 3, 2 output return spanning 2 pitches | 0–1000 V peak, 0.01 Hz–1 MHz, offset ±1000 V. DC reads offset, transient uses offset + amplitude × sin(2πft) | Full DTA. RC sweep |
| Function generator | Module 9 × 7 × 3, 2 output return spanning 2 pitches | Same ranges as AC. Sine, bipolar square or triangle, unipolar pulse. Square and pulse duty 0.01–0.99. Time-domain shapes only | Full DTA. Period and duty measurement |
| Red LED | Ø3 dome, 2 anode cathode | Forward knee 0.1–10 V, 10 Ω above knee, 1 GΩ off, overload warning above 20 mA | Simplified DT. Series current limiting |
| Rectifier, [1N4007](https://www.vishay.com/docs/88503/1n4001.pdf) | Axial Ø2.5 × 5, 2 anode banded cathode spanning 3 pitches | Forward knee 0.01–5 V, 2 Ω above knee, 1 GΩ off. No reverse recovery | Simplified DT. Half-wave rectification |
| Zener, [BZX55C5V1](https://www.vishay.com/docs/85604/bzx55.pdf) | Axial Ø2 × 4, 2 anode banded cathode spanning 3 pitches | Rectifier law plus 0.5–200 V reverse breakdown with 5 Ω slope resistance | Simplified DT. Shunt regulation |

## P2–3 · Active parts and logic

For implicitly powered outputs use a common reference. Within each connected circuit the first battery by ID defines zero at its negative lead. With no battery the first AC or generator return serves this role. Supply current, device heating, bandwidth, delay and noise are outside these models.

| Family and example | Lab package and pins | Parameters and electrical law | Modes and experiment |
| --- | --- | --- | --- |
| NPN / [PNP](https://www.onsemi.com/pdf/datasheet/2n3906-d.pdf), 2N3904 / 2N3906 | 5 × 4 × 5, 3 collector base emitter | β = 1–1000, junction knee 0.1–2 V. 500 Ω base slope above knee, collector current β times base current capped by a 5 Ω saturation path. PNP reverses signs | Experimental DT. Low-side and high-side switching |
| N-channel MOSFET, [2N7000](https://www.onsemi.com/download/data-sheet/pdf/2n7000ta-d.pdf) | Tabbed 7 × 3 × 9, 3 drain gate source | Threshold 0.01–20 V, k = 1 µA/V²–100 A/V². Long-channel square law, saturation current k(Vgs−Vth)²/2. No body diode | Experimental DT. Transfer curve |
| Op-amp, [LM358](https://www.ti.com/lit/ds/symlink/lm358.pdf) | Single amplifier module 7 × 6 × 2.5, 3 + − out | Gain 1–10⁶, symmetric rail magnitude 0.1–100 V. Gain times differential voltage clipped at rails with 10 Ω output | Experimental DT. Negative feedback |
| Comparator, [LM393](https://www.ti.com/lit/ds/symlink/lm393.pdf) | Single comparator module 7 × 6 × 2.5, 3 + − out | Same gain, rails and driven output as op-amp. LM393's open collector is absent | Experimental DT. Threshold detector |
| AND, OR, XOR · [74HC08](https://www.ti.com/lit/ds/symlink/sn74hc08.pdf), 74HC32, 74HC86 | Single gate module 7 × 6 × 2.5, 3 A B out | Logic high H = 1–15 V, input asserted above H/2. Both, either or exactly one asserted respectively. Output 0 or H through 10 Ω | Simplified DT. Truth tables and adders |
| Inverter, 74HC04 | Single gate module 7 × 6 × 2.5, 2 A out | Same range and threshold. Output high for A ≤ H/2 | Simplified DT. Inversion |
| 555 timer, [NE555](https://www.ti.com/lit/ds/symlink/ne555.pdf) | Astable carrier 7 × 6 × 2.5, 3 trigger/threshold discharge output | Supply H = 5–15 V. Set latch at H/3, clear at 2H/3. Discharge connects through 5 Ω when low | Experimental DT. External RC oscillator |
| D flip-flop, [74HC74](https://www.ti.com/lit/ds/symlink/sn74hc74.pdf) | Single register module 7 × 6 × 2.5, 3 D clock Q | H = 1–15 V. Initially low. Capture D on each low-to-high transition of clock above H/2 | Simplified DT. Sample and hold a logic bit |
| Counter, generic divide-by-2N | Divider module 7 × 6 × 2.5, 3 clock reset Q | H = 1–15 V, N = 1–128 whole rising edges per toggle. A high reset clears Q and count. Same input threshold as gates | Simplified DT. Divide 1 kHz to 250 Hz with N = 2 |

For a 555 astable, connect R1 from the supply to discharge, R2 from discharge to the joined trigger/threshold input and C from that input to ground. Set H to the supply voltage. The oscillator has no stable DC operating point. Use the scope and estimate its steady period as ln(2) × (R1 + 2R2) × C when R1 and R2 greatly exceed 5 Ω. Two 10 kΩ resistors and 1 µF give about 20.79 ms. Ignore the first charge from zero when measuring period.

Each transient acquisition starts with low register and counter outputs. Both sample the solved inputs at discrete time steps. Start the clock low and allow multiple samples per pulse. The DC result for these two modules is their initial state.

## Bench instruments

These tools attach to existing nets or branches. They are separate from the placeable models.

| Instrument and connections | Model limits and example |
| --- | --- |
| Voltmeter / ammeter / multimeter, 48 × 78 × 17 mm, 2 red black jacks | Simplified D. Red minus black voltage, ideal series 0 V current sensor, 1 mA test for isolated resistor, potentiometer and switch networks. No range clipping or fuse. Measure divider voltage, branch current or equivalent resistance |
| Oscilloscope, 45 × 32 × 15 mm, 4 A+ A− B+ B− jacks | Simplified T. Two non-loading differential channels or selected branch current. 100 ns–5 s/div, 1 µ–500 V or A/div. Sample extrema, RMS and period from crossings. Compare input and output of a filter |
| Logic analyzer, same housing and four probe contacts | Simplified T. Two sampled levels with adjustable common threshold, default 2.5 V. No protocol decoder. Compare an input and inverter output |
| AC sweep, same housing and A pair plus selected excitation | Full A for linear networks. Gain and phase over 401 log-spaced frequencies, 0 < start < stop. Compare a low-pass corner with 1/(2πRC) |

## Unsupported components

These are engineering targets only. Proposed module dimensions and design ranges guide future work. No part below can be enabled by naming a preset after it. Pin lists use package order for ICs and logical order for proposed modules. A slash marks an active-low pin.

| Priority and family | Package, ordered pins and proposed range | Required model and lab |
| --- | --- | --- |
| P1 momentary push button, [B3F family](https://omronfs.omron.com/en_US/ecb/products/pdf/en-b3f.pdf) | 6 × 6 × 4.3 mm module with 2 A B terminals, released/pressed | Time-dependent normally open contact with press/release events. RC debouncing |
| P2 transformer | Generic 20 × 16 × 15 mm teaching module, 4 primary dot, primary return, secondary dot, secondary return. 1 mH–10 H per winding, coupling 0–0.999 | Coupled inductors with M = k√(L1 L2) and independent references. T/A turns ratio |
| P2 N-channel JFET, [J112](https://www.onsemi.com/pdf/datasheet/j111-d.pdf) | TO-92 about 5 × 4 × 5 mm, 3 drain source gate. Cutoff −5 to −1 V, IDSS ≥5 mA | Depletion law with gate junction, DC transfer and T analog switch |
| P3 full timer package, [NE555](https://www.ti.com/lit/ds/symlink/ne555.pdf) | DIP-8 about 10 × 6.4 mm, GND TRIG OUT /RESET CTRL THRES DISCH VCC. 5–15 V | Separate trigger, reset, control and supply pins. T monostable and voltage-controlled timing |
| P3 full dual flip-flop package, [74HC74](https://www.ti.com/lit/ds/symlink/sn74hc74.pdf) | DIP-14 about 19 × 6.4 mm, /CLR1 D1 CLK1 /PRE1 Q1 /Q1 GND /Q2 Q2 /PRE2 CLK2 D2 /CLR2 VCC. 2–6 V | Two edge-triggered bits with asynchronous preset and clear. T frequency divider |
| P3 parallel 4-bit counter, [74HC161](https://www.ti.com/lit/ds/symlink/sn74hc161.pdf) | DIP-16 about 19 × 6.4 mm, /CLR CLK A B C D ENP GND /LOAD ENT QD QC QB QA RCO VCC. 2–6 V | Four stored bits, load, reset, enables and carry. T modulo counter |
| P3 seven-segment display, [SC56-11EWA](https://www.kingbrightusa.com/images/catalog/spec/sc56-11ewa.pdf) | 12.7 × 19 mm face, 10 e d common c DP b a common f g. Target 0–10 mA per segment | Eight LED paths sharing cathodes and current-driven rendering. D/T numeric output |
| P3 buzzer | Generic Ø12 × 9 mm active unit, 2 + − contacts. Target 3–5 V | Load current and voltage threshold with state indicator. D/T alarm |

## Extending the library

1. Add the device key in [contracts.ts](../src/registry/contracts.ts). Define metadata, supported modes, numeric SI parameter bounds, defaults, choices, asset and ordered contacts in [index.ts](../src/registry/index.ts). Keep electrical pin keys stable across custom labels.
2. Supply a GLB using the [Blender generator](../tools/blender/build.py). Match each pin_N marker to its registry offset multiplied by the board pitch. Test all quarter turns, rejected placements and serialized round trips.
3. Implement terminal orientation in [topology](../src/sim/topology/index.ts) and equations, sign conventions, mode checks and diagnostics in the [solver](../src/sim/advanced/engine.ts). A new stateful device needs an update rule and initial conditions.
4. Add an independent electrical check in [registry circuit tests](../src/registry/circuit.test.ts) plus solver-specific cases. Run `npm test -- src/registry`, then the full suite, type checking, lint and build. Verify search, placement, editing, measurement and reload in a browser before marking support.

## Reproduce the catalogue checks

Run `npm run test:e2e -- tests/e2e/registry.spec.ts`. The first test lays out the full set of parts without wiring them, so floating-node diagnostics on that board are expected. It checks search by name and part number, placement, pin labels, inspector values and asset requests where WebGL is available. Separate tests check independent capacitor values, inductor edits and six powered outputs using the virtual multimeter. The registry unit tests exercise all 19 new electrical models with explicit bias or AC/transient fixtures.
