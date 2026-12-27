import { expect, test } from 'vitest'
import { crossing, cutoff, metrics } from './measurements'
test('edge crossings interpolate and honor trigger slope', () => {
  const points = [-1, 3, 0, -1, 3]
  expect(crossing(points, 0, false)).toBe(0.25)
  expect(crossing(points, 0, true)).toBe(2)
  expect(crossing(points, 5, true)).toBeNull()
  expect(metrics(points, 1e-3).period).toBeCloseTo(0.003, 10)
})
test('DC and unipolar steps have no measured period', () => {
  expect(metrics([0, 0, 5, 5], 0.001).period).toBeNull()
  expect(metrics([-2, -2, -2], 1)).toMatchObject({ period: null, rms: 2 })
})
test('logarithmic interpolation follows a first order rolloff', () => {
  const hz = Array.from({ length: 401 }, (_, i) => 10 ** (i / 80))
  const db = hz.map((f) => -10 * Math.log10(1 + (2 * Math.PI * f * 0.001) ** 2))
  expect(cutoff(hz, db)).toBeCloseTo(159.15, 1)
  expect(
    cutoff(
      hz,
      db.map(() => 0),
    ),
  ).toBeNull()
})
