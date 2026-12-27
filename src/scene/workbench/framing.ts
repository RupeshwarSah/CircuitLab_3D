import { MathUtils, Vector3 } from 'three'

// Board, adjacent instruments and the top of the mat in millimeters.
const bounds = [
  { x: [-5, 210], y: [-8, 12], z: [-45, 68] },
  { x: [170, 231], y: [-8, 7], z: [-47, 38] }, // multimeter
  { x: [135, 216], y: [-8, -3], z: [60, 86] }, // cable loops
  { x: [80, 170], y: [-8, 33], z: [-60, -22] }, // lamp
]
export const focus = new Vector3(113, 0, 11.5)
export const fieldOfView = 32
export const initialDirection = new Vector3().setFromSphericalCoords(
  1,
  MathUtils.degToRad(32),
  MathUtils.degToRad(-10),
)
export const topDirection = new Vector3(0, 1, 0.00001).normalize()

// Project the work area's corners onto the camera axes. Near corners need
// extra distance so the tilted view still fits in narrow editor layouts.
export function fitDistance(aspect: number, direction = initialDirection): number {
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize()
  const up = new Vector3().crossVectors(direction, right)
  const vertical = Math.tan(MathUtils.degToRad(fieldOfView / 2)) * 0.965
  const horizontal = aspect * vertical
  let distance = 0
  const corner = new Vector3()
  for (const box of bounds) {
    for (const x of box.x) {
      for (const y of box.y) {
        for (const z of box.z) {
          corner.set(x, y, z).sub(focus)
          const reach = Math.max(
            Math.abs(corner.dot(right)) / horizontal,
            Math.abs(corner.dot(up)) / vertical,
          )
          distance = Math.max(distance, reach + corner.dot(direction))
        }
      }
    }
  }
  return distance
}

// Looking slightly down each axis keeps individual socket rows visible.
const inspectionDirection = (yaw: number) =>
  new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(68), MathUtils.degToRad(yaw))

export const views = {
  fit: initialDirection,
  top: topDirection,
  front: inspectionDirection(0),
  side: inspectionDirection(90),
  rear: inspectionDirection(180),
  perspective: new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(48), MathUtils.degToRad(-38)),
}

export type View = keyof typeof views

export function selectionFrame(points: readonly Vector3[], aspect: number) {
  const target = new Vector3()
  for (const point of points) target.add(point)
  target.divideScalar(points.length)
  const span = Math.max(...points.map((point) => point.distanceTo(target)))
  // Include a margin for the case and leads in addition to the terminal span.
  target.y += 2
  const tangent = Math.tan(MathUtils.degToRad(fieldOfView / 2)) * Math.min(1, aspect)
  return { target, distance: (span + 12) * Math.hypot(1, 1 / tangent) }
}
