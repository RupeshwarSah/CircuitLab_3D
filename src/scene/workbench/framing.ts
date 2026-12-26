import { MathUtils, Vector3 } from 'three'

// Board, adjacent instruments and the top of the mat in millimeters.
const bounds = { x: [-5, 210], y: [-8, 12], z: [-45, 68] }
export const focus = new Vector3(102.5, 0, 11.5)
export const fieldOfView = 32
export const initialDirection = new Vector3().setFromSphericalCoords(
  1, MathUtils.degToRad(32), MathUtils.degToRad(-10),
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
  for (const x of bounds.x) {
    for (const y of bounds.y) {
      for (const z of bounds.z) {
        corner.set(x, y, z).sub(focus)
        const reach = Math.max(
          Math.abs(corner.dot(right)) / horizontal,
          Math.abs(corner.dot(up)) / vertical,
        )
        distance = Math.max(distance, reach + corner.dot(direction))
      }
    }
  }
  return distance
}
