import { z } from 'zod'
import { Mesh, MeshStandardMaterial, type Group } from 'three'
import { aligned, type AssetKind } from './bindings'

const entry = z.object({
  key: z.string(),
  url: z.string().regex(/^\/models\/[a-z]+\.[a-f0-9]{12}\.glb$/),
  requiredNodes: z.array(z.string()),
  requiredMaterials: z.array(z.string()),
})
const manifest = z.object({ version: z.literal(1), assets: z.record(z.string(), z.unknown()) })
export type ModelEntry = z.infer<typeof entry>

export function descriptor(data: unknown, kind: AssetKind) {
  const table = manifest.safeParse(data)
  if (!table.success) return null
  const record = entry.safeParse(table.data.assets[kind])
  if (!record.success || record.data.key !== kind || !record.data.url.startsWith('/models/' + kind + '.')) {
    return null
  }
  return record.data
}

let pending: Promise<unknown> | undefined
export function getManifest() {
  pending ??= fetch('/models/manifest.json')
    .then(response => response.ok ? response.json() : null)
    .catch(() => null)
  return pending
}

export function compatible(scene: Group, kind: AssetKind, record: ModelEntry) {
  if (!aligned(scene, kind, 1000)) return false
  if (!record.requiredNodes.every(name => scene.getObjectByName(name))) return false
  const materials = new Set<string>()
  let valid = true
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return
    if (!(node.material instanceof MeshStandardMaterial) || !node.geometry.hasAttribute('position')) {
      valid = false
      return
    }
    materials.add(node.material.name)
    if (node.material.name === 'bands' && !node.geometry.hasAttribute('color')) valid = false
  })
  return valid && materials.size > 0 && record.requiredMaterials.every(name => materials.has(name))
}
