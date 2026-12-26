import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { type InstancedMesh, Matrix4, Raycaster, Vector3, type Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { holeById } from '../../board'
import { batchModels, type BatchPart } from './batches'
import { descriptor } from './manifest'

async function load(kind: BatchPart['kind']) {
  const manifest = JSON.parse(readFileSync('public/models/manifest.json', 'utf8'))
  const file = readFileSync('public' + descriptor(manifest, kind)!.url)
  return (await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')).scene
}

function resistor(index: number, rotationDeg: BatchPart['rotationDeg'] = 0): BatchPart {
  const x = 5 + index * 5
  const b = { 0: 'A' + (x + 4), 90: 'E' + x, 180: 'A' + (x - 4), 270: 'A' + x }
  return {
    kind: 'resistor', id: 'R' + index, rotationDeg, resistanceOhms: 290,
    pins: { a: (rotationDeg === 270 ? 'E' : 'A') + x, b: b[rotationDeg] },
  }
}

function pick(group: Group, part: BatchPart) {
  const a = holeById.get(part.pins.a)!
  const b = holeById.get(part.pins.b)!
  const origin = new Vector3((a.xMm + b.xMm) / 2, 20, (a.yMm + b.yMm) / 2)
  const hit = new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(group)[0]!
  return hit.object.userData.partIds[hit.instanceId!]
}

it.each([true, false])('picks the correct part through rotation and reordering, imported=%s', async imported => {
  const source = imported ? await load('resistor') : null
  const parts = [resistor(0), resistor(2, 90), resistor(4, 180), resistor(6, 270)]
  for (const order of [parts, [...parts].reverse()]) {
    const batch = batchModels(source, order, null)
    for (const part of parts) expect(pick(batch.group, part)).toBe(part.id)
    batch.dispose()
  }
})

it('reduces 30 resistor surfaces to three, isolating changes to bands and selection', async () => {
  const source = await load('resistor')
  const parts = Array.from({ length: 10 }, (_, i) => resistor(i))
  const plain = batchModels(source, parts, null)
  expect(plain.group.children).toHaveLength(3)
  plain.dispose()
  const other = { ...resistor(10), resistanceOhms: 1000 }
  const batch = batchModels(source, [...parts, other], 'R3')
  const bodies = batch.group.children.filter(mesh => mesh.name === 'resistor') as InstancedMesh[]
  expect(bodies.map(mesh => mesh.count)).toEqual([9, 1, 1])
  expect(bodies[1]!.userData.partIds).toEqual(['R3'])
  expect(bodies[1]!.material).not.toBe(bodies[0]!.material)
  expect(bodies[0]!.material).toBe(bodies[2]!.material)
  const bands = batch.group.children.filter(mesh => mesh.name === 'bands') as InstancedMesh[]
  expect(bands[0]!.geometry.getAttribute('color').array)
    .not.toEqual(bands[2]!.geometry.getAttribute('color').array)
  expect(pick(batch.group, other)).toBe(other.id)
  batch.dispose()
})

it('batches eight switches in eight draws while preserving both lever poses', async () => {
  const source = await load('switch')
  const parts = Array.from({ length: 8 }, (_, i): BatchPart => ({
    kind: 'switch', id: 'S' + i, closed: i % 4 !== 0, rotationDeg: 0,
    pins: { a: 'E' + (i * 5 + 1), b: 'E' + (i * 5 + 3) },
  }))
  const batch = batchModels(source, parts, null)
  expect(batch.group.children).toHaveLength(8)
  const levers = batch.group.children.filter(child => child.name === 'switch_lever') as InstancedMesh[]
  expect(levers.map(lever => lever.count)).toEqual([2, 6])
  const matrix = new Matrix4()
  levers[0]!.getMatrixAt(0, matrix)
  expect(new Vector3(0, 1, 0).transformDirection(matrix).z).toBeGreaterThan(0)
  levers[1]!.getMatrixAt(0, matrix)
  expect(new Vector3(0, 1, 0).transformDirection(matrix).z).toBeLessThan(0)
  for (const part of parts) expect(pick(batch.group, part)).toBe(part.id)
  batch.dispose()
})
