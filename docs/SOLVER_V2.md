# Electrical simulation

## Engine choice

The TypeScript solver runs in the browser and has no DOM, WebGL or file dependencies.
It extends the board contact graph, per-island analysis, meter and scaled pivoting
already covered by V1 tests. Islands built entirely from V1 components retain the V1
DC and LED path. Mixed islands use the device stamps in
[`engine.ts`](../src/sim/advanced/engine.ts). DC checks the unscaled Kirchhoff
equations after elimination. Each disconnected island gets its own voltage reference.

[ngspice](https://ngspice.sourceforge.io/docs.html) offers more complete models
and adaptive transient analysis. Its [FAQ](https://ngspice.sourceforge.io/faq.html)
describes its modified BSD license. A distribution would also need a review of the
specific build, bundled dependencies and model licenses.
[Emscripten](https://emscripten.org/docs/compiling/Deploying-Pages.html) could
package a C core as WebAssembly. A browser port would need initialization,
restricted input, a worker, cancellation and output mapping. No such build was
tested or bundled. Small educational networks fit the existing dense solver
without a second runtime. Work grows cubically with matrix size. Acquisitions
currently run synchronously, so large networks may pause rendering.

## Analyses

- **DC.** Capacitors are open circuits. Inductors are ideal 0 V sources. Generators
  contribute their configured DC offset, which can differ from waveform mean.
  A disconnected capacitor can have an undefined DC voltage and still hold a
  specified initial charge in a transient experiment.
- **Transient.** Each acquisition restarts at the specified capacitor voltage and
  inductor current. A first step of one millionth of the sample interval approximates
  the initial conditions. Subsequent samples use fixed-step backward Euler.
  The [storage companion equations](https://qucs.sourceforge.net/tech/node26.html)
  give `Ic = C (V − Vprev) / Δt` and `Il = Iprev + V Δt / L`.
  The method damps fast events and resonances. Reduce the time scale and check
  convergence before interpreting edges or peaks. The solver warns below ten
  samples per input cycle. Narrow pulses may require many more.
- **AC.** For a linear island, excite one voltage source with a 1 V phasor and
  short all other independent voltage sources. Use admittances `jωC` and
  `1/(jωL)`. Solve the real block system for real and imaginary parts.
  Magnitude uses 20 log10 with a −300 dB floor, phase uses atan2 in degrees.
  A voltage probe measures V/V and a branch probe measures A/V. Nonlinear
  islands are rejected. No bias-point linearization is attempted.

## Models and conventions

The registry defines ranges, units and pins. Generator amplitude means peak
voltage around offset for sine, square and triangle. Pulse ranges from offset
to offset plus amplitude. Duty is the fraction high for square and pulse.
The DMM uses DC. Its resistance mode injects 1 mA into isolated resistor,
potentiometer and switch networks. Current mode inserts a 0 V source. Scope
probes are independent of temporary meter connections.

| Model | Approximation |
| --- | --- |
| Potentiometer | Two resistors. Position is the fraction from A to wiper. Each section has a 10 µΩ minimum. |
| Diode, Zener, LED | Piecewise linear with 1 GΩ off resistance. Conducting slope resistance is 2 Ω forward, 5 Ω in Zener breakdown and 10 Ω for LEDs. |
| NPN and PNP | Forward piecewise base junction with 500 Ω slope resistance. Collector current follows β·Ib, limited by a 5 Ω saturated collector path. No reverse-active model. |
| NMOS | Long-channel square law with saturation current k·(Vgs − Vth)²/2. Symmetric channel without a body diode. |
| Amplifier and comparator | Differential gain clipped at implicit symmetric rails. Output resistance is 10 Ω. No slew or bandwidth limits. |
| AND, OR, XOR, NOT | Zero delay. Threshold is half the configured high level. Output resistance is 10 Ω. Drive every input explicitly. |

Implicit rails and gates refer to the first battery negative by sorted ID,
otherwise the first AC or generator return. Wire all signal returns to this
common node. Positive measured current enters A, collector, drain or driven
output. Power is omitted for multi-pin models and implicit supplies.

The advanced solver limits DC islands to 180 unknowns, time and frequency
analyses to 64, nonlinear iterations to 32, transient samples to 8193,
probes to 16 and sweep points to 2048. Floating nodes, ideal source loops,
failed convergence and unsupported modes produce diagnostics. A failed
acquisition leaves the corresponding channels empty.

## Stateful teaching modules

All three models use a 10 Ω output driver. Their supply and ground are implicit.
They expose selected functions through three terminals. They omit package-level
timing, propagation delay, supply current and additional control pins.

- **[555 astable](https://www.ti.com/lit/ds/symlink/ne555.pdf).** The timing input
  A ties trigger and threshold together. Set High to the external supply level.
  Wire R1 from supply to discharge B, R2 from B to A and C from A to ground.
  A previous timing sample at or below High/3 sets the output. A sample at or
  above 2·High/3 clears it, connecting B to ground through 5 Ω. Between these
  levels the latch holds. A DC analysis without a stable state reports the
  oscillation and suggests the scope. For R1 = R2 = 10 kΩ and C = 100 nF,
  the ideal high interval is ln(2)·(R1+R2)·C ≈ 1.386 ms and the low interval
  is approximately ln(2)·R2·C ≈ 0.693 ms. The first charge from zero takes
  ln(3)·(R1+R2)·C ≈ 2.197 ms. Discharge resistance and sampling shift the period.
- **[D flip-flop](https://www.ti.com/lit/ds/symlink/sn74hc74.pdf).** On a rising
  edge at B, Q captures data A. It holds that value until another rising edge.
- **[Counter](https://www.ti.com/lit/ds/symlink/sn74hc161.pdf).** The teaching
  divider exposes one output. Every N rising edges of clock A toggle Q,
  giving f_out = f_clock/(2N) for N = 1…128. Reset B is active high and clears
  Q and the count independently of the clock.

The two digital modules start low for DC and at each new acquisition. An
initially high clock is not an edge. All registers read settled input voltages
at the same sample before new outputs are applied. A register used as a clock
for another stage can therefore incur one sample of latency. Edges between
samples can be missed. For timing measurements, reduce the time scale until
the result stabilizes.

## Verification

Run `npm test -- src/sim src/registry`. The
[analytical tests](../src/sim/advanced/index.test.ts) include the 100 ms RC
step, 159.15 Hz RC cutoff, RL response, RLC resonance, bridge rectification,
transistor regions, closed-loop gain, gate truth tables, waveform changes,
meter insertion and disconnected probes. For the 1 kΩ and 100 µF example,
the reference voltage is 5(1 − exp(−t/0.1)) V, or 3.1606 V after 100 ms.
