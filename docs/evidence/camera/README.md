# Camera and socket checks

The Chromium test in [camera.spec.ts](../../../tests/visual/camera.spec.ts) uses the actual WebGL canvas at 1440 × 900. It reads the rendered camera direction and compares every jumper terminal's world coordinates with rendered socket centers. It drives the app with mouse and keyboard events.

| Capture | Observed result |
| --- | --- |
| [Orbit](orbit.png) | Right drag changed yaw from −10° to 106.64° and polar angle from 32° to 53.60°. A subsequent left drag in Select reached 145.52° yaw. Neither gesture added an undo entry. |
| [Focus](focus.png) | A resistor placed by pointer at A36 was rotated and moved to A39–E39. Focus centered its pins. The test also checked middle drag, wheel zoom and Fit. |
| [Front](front.png), [Side](side.png), [Rear](rear.png) | The presets face the board at 0°, 90° and 180° yaw with a 22° downward angle for socket visibility. |
| [Perspective](perspective.png), [Top](top.png) | A jumper started at E35 and finished at F35 across an intervening camera orbit. All 20 terminals stayed on their sockets and the starter meter retained +2.130 V throughout all five presets. |

The test then clicked the rendered oscilloscope and opened the Signal instruments dialog. Both Chromium picking regressions passed in the same run, including the physical switch, canceled click, high-DPI taps, and two-tap wire with a resistance measurement.

To refresh the captures with a development server already running on port 5173, run the following from the repository root.

```sh
PLAYWRIGHT_BROWSERS_PATH=.cache/browsers PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173 LAB_CAPTURE=1 node_modules/.bin/playwright test --project=visual tests/visual/camera.spec.ts
```

The camera looks from above the mat with unrestricted yaw and a polar range from overhead to 84°. At the lowest viewing angles socket rows overlap visually. Use Focus, zoom or the socket picker for precise placement. The electrical layout still uses one 830-socket board.
