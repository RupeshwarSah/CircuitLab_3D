import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  fieldOfView,
  fitDistance,
  focus,
  initialDirection,
  topDirection,
  views,
  selectionFrame,
} from './framing'

function project(aspect: number, direction: Vector3) {
  const camera = new PerspectiveCamera(fieldOfView, aspect, 0.5, 4000)
  camera.position.copy(focus).addScaledVector(direction, fitDistance(aspect, direction))
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  return (x: number, y: number, z: number) => new Vector3(x, y, z).project(camera)
}

describe('workbench framing', () => {
  it.each([0.72, 1.25, 1.6, 2.1])('keeps the assembly visible at aspect %f', (aspect) => {
    for (const direction of Object.values(views)) {
      const toScreen = project(aspect, direction)
      for (const x of [-5, 210]) {
        for (const z of [-45, 68]) {
          for (const y of [-8, 12]) {
            const point = toScreen(x, y, z)
            expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(0.97)
            expect(Math.abs(point.z)).toBeLessThan(1)
          }
        }
      }
    }
  })

  it('frames both terminals with room for the case at narrow and wide aspects', () => {
    const points = [new Vector3(5, 0, 5), new Vector3(130, 0, 10)]
    for (const aspect of [0.7, 1.4]) {
      const { target, distance } = selectionFrame(points, aspect)
      const camera = new PerspectiveCamera(fieldOfView, aspect, 0.5, 4000)
      camera.position.copy(target).addScaledVector(views.perspective, distance)
      camera.lookAt(target)
      camera.updateMatrixWorld()
      for (const terminal of points) expect(Math.abs(terminal.clone().project(camera).x)).toBeLessThan(0.95)
    }
  })

  it('presents a large board rising gently to the right and squares it in top view', () => {
    const initial = project(1.25, initialDirection)
    const left = initial(0, 0, 27.5)
    const right = initial(166, 0, 27.5)
    expect(right.y).toBeGreaterThan(left.y)
    expect((right.x - left.x) / 2).toBeGreaterThan(0.64)
    const top = project(1.25, topDirection)
    expect(top(0, 0, 27.5).y).toBeCloseTo(top(166, 0, 27.5).y, 8)
  })
})
