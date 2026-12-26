import { TubeGeometry, Vector3 } from 'three'
import { assert, expect, test } from 'vitest'
import { holeById } from '../../board'
import { cableRoute, jacketStart, jumperRoute, jumperSpan } from './path'

test('the loose end follows a point in the trench without snapping to either strip', () => {
  const start = holeById.get('E28')!
  const point = { xMm: start.xMm, yMm: 27.5 }
  const span = jumperSpan(start, point)
  assert(span)
  expect(span.path.getPointAt(1).distanceTo(new Vector3(point.xMm, jacketStart, point.yMm))).toBeLessThan(
    1e-8,
  )
  expect(jumperSpan(start, start)).toBeNull()
})

test.each(['A2', 'A12', 'J63', 'top.minus.36'])('A1 to %s fits both sockets and rises gently', (end) => {
  const route = jumperRoute({ start: 'A1', end, bends: [] })
  assert(route)
  const { path, segments } = route
  for (const [u, hole] of [
    [0, 'A1'],
    [1, end],
  ] as const) {
    const { xMm, yMm } = holeById.get(hole)!
    expect(path.getPointAt(u).distanceTo(new Vector3(xMm, jacketStart, yMm))).toBeLessThan(1e-8)
    expect(Math.abs(path.getTangentAt(u).y)).toBeGreaterThan(0.999)
  }
  expect(segments).toBeGreaterThanOrEqual(24)
  expect(segments).toBeLessThanOrEqual(40)
  const mesh = new TubeGeometry(path, segments, 0.63, 8)
  mesh.computeBoundingBox()
  expect(mesh.boundingBox!.min.y).toBeGreaterThan(0)
  expect(mesh.boundingBox!.max.y).toBeLessThan(9)
  for (const tangent of mesh.tangents) expect(tangent.length()).toBeCloseTo(1, 8)
  mesh.dispose()
})

test('each saved bend is sampled at its exact height and board coordinates', () => {
  const bends = [
    { xMm: 12, yMm: 28, heightMm: 6 },
    { xMm: 34, yMm: 26, heightMm: 4 },
  ]
  const route = jumperRoute({ start: 'B1', end: 'G17', bends })
  assert(route)
  const points = route.path.getSpacedPoints(route.segments)
  for (const { xMm, yMm, heightMm } of bends) {
    const expected = new Vector3(xMm, heightMm, yMm)
    expect(points.some((point) => point.distanceTo(expected) < 1e-8)).toBe(true)
  }
})

test('cable endpoints match world coordinates and coincident handles do not duplicate rings', () => {
  const route = cableRoute(
    [8, 4, 2],
    [142, -2, 16],
    [
      [8, 4, 2],
      [45, 10, 9],
    ],
  )
  assert(route)
  expect(route.path.points.map((point) => point.toArray())).toEqual([
    [8, 4, 2],
    [45, 10, 9],
    [142, -2, 16],
  ])
  expect(cableRoute([1, 2, 3], [1, 2, 3], [])).toBeNull()
  expect(jumperRoute({ start: 'A1', end: 'A1', bends: [] })).toBeNull()
  expect(jumperRoute({ start: 'missing', end: 'A2', bends: [] })).toBeNull()
})
