// Validate and optimize the headless Blender exports, preserving terminal empties.
import assert from 'node:assert/strict'
import { stdout } from 'node:process'
import { readFile, writeFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { dedup, prune, weld } from '@gltf-transform/functions'
import validator from 'gltf-validator'

const io = new NodeIO()
const entries = JSON.parse(await readFile('.cache/assets/v2/index.json', 'utf8'))
for (const [name, entry] of Object.entries(entries)) {
  const document = await io.read('.cache/assets/v2/' + name + '.glb')
  await document.transform(prune({ keepLeaves: true }), weld(), dedup({ keepUniqueNames: true }))
  const data = await io.writeBinary(document)
  const { issues } = await validator.validateBytes(data, { format: 'glb' })
  assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages))
  const root = document.getRoot()
  for (const [pin, coord] of Object.entries(entry.pins)) {
    const node = root.listNodes().find((n) => n.getName() === pin)
    assert(node, name + ' missing ' + pin)
    const pos = node.getWorldMatrix().slice(12, 15)
    assert(
      coord.every((mm, i) => Math.abs(mm - pos[i] * 1000) <= 0.01),
      name + ' shifted ' + pin,
    )
  }
  const surfaces = root.listMeshes().flatMap((m) => m.listPrimitives())
  const triangles = surfaces.reduce((n, p) => n + p.getIndices().getCount() / 3, 0)
  assert(triangles > 0 && triangles < 8000 && surfaces.length <= 8)
  Object.assign(entry, { triangles, batches: surfaces.length, bytes: data.length })
  await writeFile('public' + entry.url, data)
  stdout.write(name + ' ' + data.length + ' bytes / ' + triangles + ' triangles\n')
}
await writeFile('assets/v2/metadata/models.json', JSON.stringify(entries, null, 2) + '\n')
