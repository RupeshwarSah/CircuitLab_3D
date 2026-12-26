import { expect, it } from 'vitest'
import { InstancedMesh, Matrix4, MeshBasicMaterial, Mesh, Raycaster, Vector3 } from 'three'
import { board } from '../../board'
import { moldBoard, placeSockets, socketGeometry } from './geometry'

it('keeps all 830 socket IDs and transforms aligned through reordering', () => {
  const sockets = new InstancedMesh(socketGeometry(), new MeshBasicMaterial(), 830)
  for (const holes of [board.holes, [...board.holes].reverse()]) {
    placeSockets(sockets, holes)
    expect(sockets.userData.holeIds).toEqual(holes.map(hole => hole.id))
    const matrix = new Matrix4()
    holes.forEach((hole, i) => {
      sockets.getMatrixAt(i, matrix)
      const actual = new Vector3().setFromMatrixPosition(matrix)
      expect(actual.distanceTo(new Vector3(hole.xMm, 0, hole.yMm))).toBeLessThan(0.0001)
    })
  }
})

it('leaves actual recessed openings, with flat plastic between holes', () => {
  const shell = new Mesh(moldBoard(board), new MeshBasicMaterial())
  const sockets = new InstancedMesh(socketGeometry(), new MeshBasicMaterial(), 830)
  placeSockets(sockets, board.holes)
  const ray = new Raycaster(new Vector3(0, 5, 0), new Vector3(0, -1, 0))
  for (const key of ['A1', 'E25', 'J63', 'top.plus.25', 'bottom.minus.50']) {
    const hole = board.holes.find(h => h.id === key)!
    ray.ray.origin.set(hole.xMm, 5, hole.yMm)
    expect(ray.intersectObject(shell)).toHaveLength(0)
    const hit = ray.intersectObject(sockets)[0]!
    expect(hit.point.y).toBeCloseTo(-0.86, 4)
    expect(sockets.userData.holeIds[hit.instanceId!]).toBe(key)
    ray.ray.origin.x += board.pitchMm / 2
    expect(ray.intersectObject(shell)[0]!.point.y).toBe(0)
  }
})
