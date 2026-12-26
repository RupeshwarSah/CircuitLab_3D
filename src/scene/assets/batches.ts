import { Group, InstancedMesh, Matrix4, Mesh } from 'three'
import { holeById } from '../../board'
import type { Component } from '../../model/circuit'
import { instantiate, type AssetProps } from './bindings'
import { fallback } from './fallback'

export type BatchPart = Extract<Component, { kind: 'resistor' | 'switch' }>

interface Batch {
  options: AssetProps
  ids: string[]
  transforms: Matrix4[]
}

/** Material changes and movable pivots must never bleed across instances. */
function groupByAppearance(parts: readonly BatchPart[], selected: string | null) {
  const batches = new Map<string, Batch>()
  for (const part of parts) {
    const pin = holeById.get(part.pins.a)
    if (!pin) continue
    const highlight = selected === part.id
    const key = (part.kind === 'resistor' ? part.resistanceOhms : part.closed) + ':' + highlight
    let batch = batches.get(key)
    if (!batch) {
      const options = part.kind === 'resistor'
        ? { kind: part.kind, resistanceOhms: part.resistanceOhms, selected: highlight }
        : { kind: part.kind, closed: part.closed, selected: highlight }
      batch = { options, ids: [], transforms: [] }
      batches.set(key, batch)
    }
    batch.ids.push(part.id)
    batch.transforms.push(new Matrix4()
      .makeRotationY(-part.rotationDeg * Math.PI / 180)
      .setPosition(pin.xMm, 0, pin.yMm))
  }
  return batches.values()
}

/** Build one instanced mesh per rigid surface, including any local transform
 * inherited from a lever pivot or the GLB's meter-to-millimeter scale. */
export function batchModels(source: Group | null, parts: readonly BatchPart[], selected: string | null) {
  const group = new Group()
  const releases: Array<() => void> = []
  for (const { ids, transforms, options } of groupByAppearance(parts, selected)) {
    const instance = instantiate(source ?? fallback(options), options, !!source)
    instance.model.updateMatrixWorld(true)
    instance.model.traverse(node => {
      if (!(node instanceof Mesh)) return
      const mesh = new InstancedMesh(node.geometry, node.material, ids.length)
      mesh.name = node.name
      mesh.userData.partIds = ids
      mesh.castShadow = true
      mesh.receiveShadow = true
      const world = new Matrix4()
      transforms.forEach((matrix, i) => mesh.setMatrixAt(i, world.multiplyMatrices(matrix, node.matrixWorld)))
      mesh.computeBoundingSphere()
      group.add(mesh)
      releases.push(() => mesh.dispose())
    })
    releases.push(instance.dispose)
  }
  return { group, dispose: () => releases.forEach(release => release()) }
}
