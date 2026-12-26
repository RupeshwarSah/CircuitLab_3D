import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, type InstancedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { BoardLayout } from '../../model/board'

type Hole = BoardLayout['holes'][number]
const radius = 0.44
const opening = 0.94 // half-width of the square recess in mm

/** Rounded molded panels with real holes. Replace only the flat top of each
 * rounded box with strips between the rows and spaces between the sockets. */
export function moldBoard(layout: BoardLayout) {
  const vertices: number[] = []
  const normals: number[] = []
  const uv: number[] = []
  const { widthMm: width, heightMm: depth } = layout

  function face(left: number, top: number, right: number, bottom: number) {
    vertices.push(left, 0, top, left, 0, bottom, right, 0, top,
      right, 0, top, left, 0, bottom, right, 0, bottom)
    for (let i = 0; i < 6; i++) normals.push(0, 1, 0)
  }

  function panel(start: number, end: number) {
    const box = new RoundedBoxGeometry(width, 7.5, end - start, 2, radius)
    box.translate(width / 2, -3.75, (start + end) / 2)
    const pos = box.getAttribute('position')
    const normal = box.getAttribute('normal')
    for (let i = 0; i < pos.count; i += 3) {
      if (pos.getY(i) === 0 && pos.getY(i + 1) === 0 && pos.getY(i + 2) === 0) continue
      for (let j = i; j < i + 3; j++) {
        vertices.push(pos.getX(j), pos.getY(j), pos.getZ(j))
        normals.push(normal.getX(j), normal.getY(j), normal.getZ(j))
      }
    }
    box.dispose()

    const rows = new Map<number, Hole[]>()
    for (const hole of layout.holes) {
      if (hole.yMm < start || hole.yMm > end) continue
      const row = rows.get(hole.yMm) ?? []
      row.push(hole)
      rows.set(hole.yMm, row)
    }
    let y = start + radius
    for (const [center, row] of [...rows].sort(([a], [b]) => a - b)) {
      face(radius, y, width - radius, center - opening)
      let x = radius
      for (const hole of row.sort((a, b) => a.xMm - b.xMm)) {
        face(x, center - opening, hole.xMm - opening, center + opening)
        x = hole.xMm + opening
      }
      face(x, center - opening, width - radius, center + opening)
      y = center + opening
    }
    face(radius, y, width - radius, end - radius)
  }

  panel(0, 9.05)
  panel(9.16, depth / 2 - 2)
  panel(depth / 2 + 2, depth - 9.16)
  panel(depth - 9.05, depth)

  for (let i = 0; i < vertices.length; i += 3) {
    uv.push(vertices[i]! / width, 1 - vertices[i + 2]! / depth)
  }
  const shell = new BufferGeometry()
  shell.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  shell.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  shell.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return shell
}

/** One funnel, dark well and brass contact pair, repeated at each hole.
 * Vertex colors bake the occlusion of the submillimeter recess. */
export function socketGeometry() {
  const positions: number[] = []
  const colors: number[] = []
  const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const
  function funnel(outer: number, y: number, inner: number, bottom: number,
    shades: readonly string[], interior: string) {
    for (let i = 0; i < 4; i++) {
      const [x, z] = corners[i]!
      const [u, v] = corners[(i + 1) % 4]!
      const a = [x * outer, y, z * outer]
      const b = [u * outer, y, v * outer]
      const c = [x * inner, bottom, z * inner]
      const d = [u * inner, bottom, v * inner]
      positions.push(...a, ...b, ...c, ...c, ...b, ...d)
      const light = new Color(shades[i % shades.length]).toArray()
      const dark = new Color(interior).toArray()
      colors.push(...light, ...light, ...dark, ...dark, ...light, ...dark)
    }
  }
  funnel(opening, 0, 0.68, -0.27, ['#cec7b7', '#eee9df', '#9a958c', '#89857b'], '#544f48')
  funnel(0.68, -0.27, 0.64, -0.86, ['#342f2b'], '#151417')
  for (const [start, end, y, color] of [
    [-0.64, 0.64, -0.86, '#17161a'],
    [-0.63, -0.49, -0.59, '#867357'],
    [0.49, 0.63, -0.59, '#6d5a44'],
  ] as const) {
    positions.push(start, y, -0.64, start, y, 0.64, end, y, -0.64,
      end, y, -0.64, start, y, 0.64, end, y, 0.64)
    const tint = new Color(color).toArray()
    for (let i = 0; i < 6; i++) colors.push(...tint)
  }
  const socket = new BufferGeometry()
  socket.setAttribute('position', new Float32BufferAttribute(positions, 3))
  socket.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return socket
}

export function placeSockets(mesh: InstancedMesh, holes: readonly Hole[]) {
  const transform = new Matrix4()
  mesh.userData.holeIds = holes.map(({ id, xMm, yMm }, i) => {
    mesh.setMatrixAt(i, transform.makeTranslation(xMm, 0, yMm))
    return id
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}
