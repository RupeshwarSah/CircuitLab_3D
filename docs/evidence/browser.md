# Production browser checks

Build from 5ab2179 on the local feature branch. Playwright ran the Chromium, Firefox and visual projects against the production preview on port 5174. Each line below is a passing test from the final run.

```text
✓   1 [chromium] › tests/e2e/asset-recovery.spec.ts:5:3 › divider measurements survive a missing resistor model (9.4s)
✓   2 [chromium] › tests/accessibility/board.spec.ts:17:3 › assemble and measure a voltage divider with only the keyboard (13.8s)
✓   3 [chromium] › tests/e2e/asset-recovery.spec.ts:5:3 › divider measurements survive a malformed resistor model (9.1s)
✓   4 [chromium] › tests/accessibility/board.spec.ts:17:3 › assemble and measure a voltage divider with only the pointer (7.4s)
✓   6 [chromium] › tests/accessibility/board.spec.ts:56:1 › screen reader guidance and arrow navigation reach the split supply rails (3.4s)
✓   7 [chromium] › tests/accessibility/board.spec.ts:71:1 › invalid socket search and Escape cannot add a component (4.8s)
✓   8 [chromium] › tests/e2e/experiments.spec.ts:19:1 › continuity requires a real bridge and reacts to undo and redo (8.1s)
✓   5 [chromium] › tests/e2e/circuits.spec.ts:11:1 › opening the divider return, measuring the gap and restoring it (19.3s)
✓   9 [chromium] › tests/e2e/experiments.spec.ts:43:1 › moving a resistor transforms a series network into a parallel one (7.5s)
✓  11 [chromium] › tests/e2e/experiments.spec.ts:56:1 › divider lesson rejects reversed leads and checks the midpoint (6.2s)
✓  10 [chromium] › tests/e2e/circuits.spec.ts:39:1 › a short clears affected readings but leaves the other circuit usable (15.8s)
✓  12 [chromium] › tests/e2e/experiments.spec.ts:69:1 › series meter reads zero when the switch opens (5.1s)
✓  13 [chromium] › tests/e2e/circuits.spec.ts:60:1 › LED overload reports the actual current and clears on undo (9.4s)
✓  14 [chromium] › tests/e2e/experiments.spec.ts:80:1 › LED lesson requires correcting polarity before checking current (6.9s)
✓  15 [chromium] › tests/e2e/foundation.spec.ts:4:1 › the CircuitLab 3D shell loads without uncaught errors (321ms)
✓  17 [chromium] › tests/e2e/foundation.spec.ts:15:1 › an unavailable WebGL context leaves socket and meter controls usable (502ms)
✓  16 [chromium] › tests/e2e/picking.spec.ts:24:1 › a physical switch click toggles the demo, while cancelling a press leaves it powered (5.8s)
✓  18 [chromium] › tests/e2e/projects.spec.ts:11:1 › a named divider reopens across reloads and survives a portable backup (18.6s)
✓  20 [chromium] › tests/e2e/projects.spec.ts:58:1 › unsupported imports leave unsaved changes and undo history intact (12.9s)
✓  19 [chromium] › tests/e2e/picking.spec.ts:46:1 › high-DPI socket taps and a two-tap jumper survive camera and viewport changes (37.7s)
✓  21 [chromium] › tests/e2e/projects.spec.ts:75:1 › draft recovery resumes the lesson but requires a fresh reading (11.8s)
✓  23 [chromium] › tests/e2e/signal.spec.ts:26:1 › measure sine source, change frequency, trigger, digitize and disconnect (7.8s)
✓  24 [chromium] › tests/e2e/signal.spec.ts:47:1 › build RC circuit and measure charging curve and AC cutoff (18.7s)
✓  25 [chromium] › tests/e2e/signal.spec.ts:84:1 › save and reload a custom potentiometer and its measured circuit (17.5s)
✓  22 [chromium] › tests/e2e/registry.spec.ts:29:1 › search, place and inspect every catalogue footprint (44.5s)
✓  26 [chromium] › tests/e2e/signal.spec.ts:115:1 › insert an editable copy of a saved network and undo atomically (10.7s)
✓  27 [chromium] › tests/e2e/registry.spec.ts:73:1 › multiple capacitors retain independent edits after socket reselection (10.9s)
✓  28 [chromium] › tests/e2e/signal.spec.ts:133:1 › import a numeric NMOS model card and measure the resulting drain current (9.5s)
✓  29 [chromium] › tests/e2e/registry.spec.ts:91:1 › active outputs respond to the same 5 V and 0 V inputs on the board (16.4s)
✓  30 [chromium] › tests/e2e/signal.spec.ts:150:1 › experiment gallery connects the predicted DC, AC and timer measurements (9.0s)
✓  32 [firefox] › tests/e2e/asset-recovery.spec.ts:5:3 › divider measurements survive a missing resistor model (4.2s)
✓  33 [firefox] › tests/e2e/asset-recovery.spec.ts:5:3 › divider measurements survive a malformed resistor model (2.7s)
✓  31 [firefox] › tests/accessibility/board.spec.ts:17:3 › assemble and measure a voltage divider with only the keyboard (11.7s)
✓  34 [firefox] › tests/e2e/circuits.spec.ts:11:1 › opening the divider return, measuring the gap and restoring it (5.0s)
✓  35 [firefox] › tests/accessibility/board.spec.ts:17:3 › assemble and measure a voltage divider with only the pointer (2.6s)
✓  37 [firefox] › tests/accessibility/board.spec.ts:56:1 › screen reader guidance and arrow navigation reach the split supply rails (1.1s)
✓  38 [firefox] › tests/accessibility/board.spec.ts:71:1 › invalid socket search and Escape cannot add a component (1.4s)
✓  36 [firefox] › tests/e2e/circuits.spec.ts:39:1 › a short clears affected readings but leaves the other circuit usable (4.1s)
✓  39 [firefox] › tests/e2e/experiments.spec.ts:19:1 › continuity requires a real bridge and reacts to undo and redo (2.5s)
✓  40 [firefox] › tests/e2e/circuits.spec.ts:60:1 › LED overload reports the actual current and clears on undo (2.6s)
✓  42 [firefox] › tests/e2e/foundation.spec.ts:4:1 › the CircuitLab 3D shell loads without uncaught errors (458ms)
✓  43 [firefox] › tests/e2e/foundation.spec.ts:15:1 › an unavailable WebGL context leaves socket and meter controls usable (979ms)
✓  41 [firefox] › tests/e2e/experiments.spec.ts:43:1 › moving a resistor transforms a series network into a parallel one (2.3s)
✓  45 [firefox] › tests/e2e/experiments.spec.ts:56:1 › divider lesson rejects reversed leads and checks the midpoint (1.7s)
✓  44 [firefox] › tests/e2e/picking.spec.ts:24:1 › a physical switch click toggles the demo, while cancelling a press leaves it powered (2.4s)
✓  46 [firefox] › tests/e2e/experiments.spec.ts:69:1 › series meter reads zero when the switch opens (1.8s)
✓  48 [firefox] › tests/e2e/experiments.spec.ts:80:1 › LED lesson requires correcting polarity before checking current (2.2s)
✓  47 [firefox] › tests/e2e/picking.spec.ts:46:1 › high-DPI socket taps and a two-tap jumper survive camera and viewport changes (4.3s)
✓  49 [firefox] › tests/e2e/projects.spec.ts:11:1 › a named divider reopens across reloads and survives a portable backup (5.5s)
✓  51 [firefox] › tests/e2e/projects.spec.ts:58:1 › unsupported imports leave unsaved changes and undo history intact (2.7s)
✓  52 [firefox] › tests/e2e/projects.spec.ts:75:1 › draft recovery resumes the lesson but requires a fresh reading (3.2s)
✓  53 [firefox] › tests/e2e/signal.spec.ts:26:1 › measure sine source, change frequency, trigger, digitize and disconnect (3.5s)
✓  50 [firefox] › tests/e2e/registry.spec.ts:29:1 › search, place and inspect every catalogue footprint (14.3s)
✓  55 [firefox] › tests/e2e/registry.spec.ts:73:1 › multiple capacitors retain independent edits after socket reselection (3.4s)
✓  54 [firefox] › tests/e2e/signal.spec.ts:47:1 › build RC circuit and measure charging curve and AC cutoff (5.2s)
✓  56 [firefox] › tests/e2e/registry.spec.ts:91:1 › active outputs respond to the same 5 V and 0 V inputs on the board (6.5s)
✓  57 [firefox] › tests/e2e/signal.spec.ts:84:1 › save and reload a custom potentiometer and its measured circuit (5.3s)
✓  58 [firefox] › tests/e2e/signal.spec.ts:115:1 › insert an editable copy of a saved network and undo atomically (2.6s)
✓  60 [firefox] › tests/e2e/signal.spec.ts:133:1 › import a numeric NMOS model card and measure the resulting drain current (2.6s)
✓  61 [firefox] › tests/e2e/signal.spec.ts:150:1 › experiment gallery connects the predicted DC, AC and timer measurements (3.6s)
✓  59 [visual] › tests/performance/workbench.spec.ts:31:1 › populated board stays inside the color-pass budget and sleeps when idle (8.1s)
✓  63 [visual] › tests/visual/workbench.spec.ts:6:3 › board, instruments and controls fit at 1024×768 (4.7s)
✓  64 [visual] › tests/visual/workbench.spec.ts:6:3 › board, instruments and controls fit at 1280×720 (4.9s)
✓  65 [visual] › tests/visual/workbench.spec.ts:6:3 › board, instruments and controls fit at 1920×1080 (5.2s)
✓  62 [visual] › tests/visual/camera.spec.ts:25:1 › orbit, tilt, place, rotate and connect while preserving all existing wire contacts (1.1m)
65 passed (5.1m)
```

## Intel UHD hardware benchmark

```text
✓  1 [visual] › tests/performance/workbench.spec.ts:31:1 › populated board stays inside the color-pass budget and sleeps when idle (4.9s)
{ run: 1, mode: 'orbit', frames: 299, p95: 17 }
{ run: 1, mode: 'wire', frames: 261, p95: 33.30000000074506 }
{ run: 2, mode: 'orbit', frames: 299, p95: 17.299999997019768 }
{ run: 2, mode: 'wire', frames: 271, p95: 32.79999999701977 }
{ run: 3, mode: 'orbit', frames: 300, p95: 17.100000001490116 }
{ run: 3, mode: 'wire', frames: 274, p95: 32.900000002235174 }
{ run: 4, mode: 'orbit', frames: 299, p95: 17 }
{ run: 4, mode: 'wire', frames: 278, p95: 32.599999997764826 }
{ run: 5, mode: 'orbit', frames: 299, p95: 17.199999999254942 }
{ run: 5, mode: 'wire', frames: 269, p95: 33.400000002235174 }
✓  2 [visual] › tests/performance/workbench.spec.ts:56:3 › five ten-second orbit and wiring runs (1.0m)
✓  3 [visual] › tests/performance/workbench.spec.ts:122:3 › 20 load and clear cycles release geometries and textures (42.9s)
3 passed (1.9m)
```

## Targeted follow-up after the catalogue fix

```text
✓  1 [chromium] › tests/e2e/catalogue-layout.spec.ts:4:1 › catalogue actions stay visible with a long parameter table at laptop height (4.3s)
✓  3 [firefox] › tests/e2e/catalogue-layout.spec.ts:4:1 › catalogue actions stay visible with a long parameter table at laptop height (5.9s)
✓  2 [chromium] › tests/e2e/signal.spec.ts:84:1 › save and reload a custom potentiometer and its measured circuit (11.6s)
✓  4 [firefox] › tests/e2e/signal.spec.ts:84:1 › save and reload a custom potentiometer and its measured circuit (8.5s)
✓  5 [chromium] › tests/e2e/signal.spec.ts:133:1 › import a numeric NMOS model card and measure the resulting drain current (9.4s)
✓  6 [firefox] › tests/e2e/signal.spec.ts:133:1 › import a numeric NMOS model card and measure the resulting drain current (4.0s)
✓  7 [chromium] › tests/e2e/signal.spec.ts:150:1 › experiment gallery connects the predicted DC, AC and timer measurements (6.8s)
✓  8 [firefox] › tests/e2e/signal.spec.ts:150:1 › experiment gallery connects the predicted DC, AC and timer measurements (4.8s)
8 passed (29.1s)
```

## Final production layout checks

```text
✓  1 [chromium] › tests/e2e/catalogue-layout.spec.ts:4:1 › catalogue actions stay visible with a long parameter table at laptop height (3.6s)
✓  2 [firefox] › tests/e2e/catalogue-layout.spec.ts:4:1 › catalogue actions stay visible with a long parameter table at laptop height (4.2s)
2 passed (5.0s)
```
