import { CatmullRomCurve3, Vector3 } from 'three'
import { holeById } from '../../board'
import type { Wire } from '../../model/circuit'

export type XYZ = readonly [number, number, number]
export const jacketStart = 0.85

// Allocate equal tube segments to each spline interval. This keeps short elbows
// round even on long spans and puts an actual ring at each user-defined bend.
class WirePath extends CatmullRomCurve3 {
  override getPointAt(u: number, target?: Vector3) {
    return this.getPoint(u, target)
  }

  override getTangentAt(u: number, target?: Vector3) {
    return this.getTangent(u, target)
  }
}

function route(points: Vector3[]) {
  const distinct = points.filter((point, i) => i === 0 || !point.equals(points[i - 1]!))
  if (distinct.length < 2) return null
  const intervals = distinct.length - 1
  const segments = intervals * Math.max(1, Math.round(32 / intervals))
  return { path: new WirePath(distinct), segments }
}

const shoulder = (run: number) => jacketStart + 0.48 + Math.min(0.9, run * 0.04)
const turnRadius = (run: number) => Math.min(2.7, run * 0.68)

export function cableRoute(from: XYZ, to: XYZ, via: readonly XYZ[]) {
  return route([from, ...via, to].map(point => new Vector3(...point)))
}

function elbow(start: Vector3, toward: Vector3) {
  const direction = new Vector3().subVectors(toward, start).setY(0)
  const run = direction.length()
  if (run < 0.5) return [start]
  const vertical = start.clone().setY(shoulder(run))
  direction.normalize()
  const radius = turnRadius(run)
  const turn = vertical.clone().addScaledVector(direction, radius * 0.29)
  turn.y += radius * 0.71
  const exit = vertical.clone().addScaledVector(direction, radius)
  exit.y += radius
  const points = [start, vertical, turn, exit]
  if (run > 7) points.push(exit.clone().lerp(toward, Math.min(0.4, 4 / run)))
  return points
}

export function jumperRoute({ start, end, bends }: Pick<Wire, 'start' | 'end' | 'bends'>) {
  const a = holeById.get(start)
  const b = holeById.get(end)
  if (!a || !b || a === b) return null
  return jumperSpan(a, b, bends)
}

/** Also routes the loose end between sockets, without manufacturing a hole ID. */
export function jumperSpan(
  a: { xMm: number; yMm: number },
  b: { xMm: number; yMm: number },
  bends: Wire['bends'] = [],
) {
  const from = new Vector3(a.xMm, jacketStart, a.yMm)
  const to = new Vector3(b.xMm, jacketStart, b.yMm)
  if (from.distanceToSquared(to) < 1) return null
  const waypoints = bends.map(({ xMm, yMm, heightMm }) => new Vector3(xMm, heightMm, yMm))
  if (!waypoints.length) {
    const run = from.distanceTo(to) / 2
    const rise = shoulder(run) + turnRadius(run) + Math.min(2.6, run * 0.08)
    waypoints.push(from.clone().lerp(to, 0.5).setY(rise))
  }
  return route([
    ...elbow(from, waypoints[0]!),
    ...waypoints,
    ...elbow(to, waypoints.at(-1)!).reverse(),
  ])
}
