# Laboratory projects

Open **Project gallery** in the Components panel. Search or filter by course, then inspect the predicted readings and select **Open project**. Each project opens as an editable copy. Use **Save** to keep your changes.

Each folder contains two files.

- `circuit.json` is a CircuitLab project. Import this file directly using Projects → Import JSON. Component parameters, socket assignments and wire endpoints are the parts list and wiring plan.
- `guide.json` contains the objective, calculation, measurement steps, probe locations and numerical verification. Red is positive, black is the reference. Values are volts for DC and transient measurements, decibels and degrees for AC sweeps.

The gallery reads these files together. To add a lesson, export the finished circuit, give the project a unique ID, and supply a guide following an existing example. Run the electrical checks in `src/gallery/projects.test.ts`. Each guide records the predicted value and the observed solver result. Transient checks sample 1,001 points from zero to the stated time. The on-screen scope uses the selected time scale, so its numerical integration step can differ.

## Reproduce verification

Run the following from the repository root. For browser verification, start Vite on port 5173 first. Set `PLAYWRIGHT_BASE_URL` to use another local port.

```sh
npm test -- src/gallery
PLAYWRIGHT_BROWSERS_PATH=.cache/browsers node projects/verify.mjs
```

The browser check opens each saved project, connects the specified meter or instrument probes, and compares the displayed readings with the predictions. It writes the observed readings and selected screenshots to `projects/evidence/`. The tolerances are 5 mV, 0.005 dB and 0.01° for the displayed readings. The electrical tests also run all half-adder and full-adder input combinations.
