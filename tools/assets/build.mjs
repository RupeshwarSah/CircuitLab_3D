// node tools/assets/build.mjs [--check] [resistor ...]
// --check validates the published files independently of Blender or raw exports.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { argv, stdout } from 'node:process'
import { getBounds, NodeIO, Primitive } from '@gltf-transform/core'
import { dedup, prune, weld } from '@gltf-transform/functions'
import validator from 'gltf-validator'
import { models, sourceVersion, verifyBudget } from './contract.mjs'

const io = new NodeIO()
const output = 'public/models'
const manifest = `${output}/manifest.json`
const check = argv.includes('--check')
const selected = argv.slice(2).filter(arg => arg !== '--check')
const keys = selected.length ? selected : Object.keys(models)
const roundMm = value => Math.round(value * 1e6) / 1e3 || 0

async function decode(key, data) {
  const glb = await io.binaryToJSON(data) // Also rejects external dependencies.
  assert.equal(glb.json.asset.version, '2.0')
  assert(!glb.json.extensionsUsed?.length, `${key}: unsupported extensions ${glb.json.extensionsUsed}`)
  assert(!glb.json.cameras?.length, `${key}: omit cameras`)
  const doc = await io.readJSON(glb)
  const maxResolution = key === 'workbench' ? 2048 : key === 'multimeter' ? 1024 : 512
  for (const texture of doc.getRoot().listTextures()) {
    assert(['image/jpeg', 'image/png'].includes(texture.getMimeType()), `${key}: unsupported texture`)
    assert(texture.getSize()?.every(side => side <= maxResolution), `${key}: oversized texture`)
  }
  return doc
}

function inspect(key, doc) {
  const { nodes, materials = [], pitch } = models[key]
  const root = doc.getRoot()
  assert.equal(root.listScenes().length, 1, `${key}: expected one scene`)
  const scene = root.listScenes()[0]
  const anchors = {}
  const slots = new Set()
  let drawCalls = 0
  let triangles = 0
  scene.traverse(node => {
    const name = node.getName()
    if (nodes.includes(name)) {
      assert(!anchors[name], `${key}: duplicate ${name}`)
      anchors[name] = node.getWorldMatrix()
    }
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      assert.equal(primitive.getMode(), Primitive.Mode.TRIANGLES)
      assert(primitive.getAttribute('NORMAL'), `${key}: missing vertex normals`)
      const material = primitive.getMaterial()?.getName()
      if (material === 'bands') {
        assert(primitive.getAttribute('COLOR_0'), 'Resistor bands need editable vertex colors')
      }
      slots.add(material)
      triangles += (primitive.getIndices() ?? primitive.getAttribute('POSITION')).getCount() / 3
      drawCalls++
    }
  })
  assert(triangles > 0 && Number.isInteger(triangles), `${key}: invalid geometry`)
  for (const name of nodes) assert(anchors[name], `${key}: missing node ${name}`)
  for (const name of materials) assert(slots.has(name), `${key}: missing material ${name}`)
  if (pitch) {
    for (const [index, name] of nodes.slice(0, 2).entries()) {
      const [x, y, z] = anchors[name].slice(12, 15).map(value => value * 1000)
      // Rotation about the board origin preserves Euclidean alignment error.
      assert(Math.hypot(x - index * pitch, y, z) <= 0.05, `${key}: ${name} misaligned`)
    }
  }
  const { min, max } = getBounds(scene)
  assert([...min, ...max].every(Number.isFinite))
  const boundsMm = { min: min.map(roundMm), max: max.map(roundMm) }
  return { anchors, boundsMm, drawCalls, triangles }
}

async function publishable(key, data, original) {
  const { issues } = await validator.validateBytes(data, { format: 'glb', writeTimestamp: false })
  for (const { severity, message, pointer } of issues.messages) {
    if (severity <= 1) stdout.write(`${key} ${pointer}: ${message}\n`)
  }
  assert.equal(issues.numErrors, 0, `${key}: Khronos glTF validation failed`)
  const { anchors, boundsMm, triangles, drawCalls } = inspect(key, await decode(key, data))
  if (original) {
    assert.deepEqual(anchors, original.anchors, `${key}: changed anchor or pivot`)
    assert.deepEqual(boundsMm, original.boundsMm, `${key}: changed dimensions`)
  }
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  stdout.write(`${key}: ${data.length} bytes, ${triangles} triangles, ${drawCalls} draws, ${issues.numWarnings} warnings\n`)
  return {
    key, url: `/models/${key}.${hash}.glb`, sourceVersion,
    requiredNodes: models[key].nodes, requiredMaterials: models[key].materials ?? [],
    boundsMm, bytes: data.length, triangles, drawCalls,
  }
}

async function optimize(key) {
  const raw = await readFile(`.cache/assets/raw/${key}.glb`)
  const doc = await decode(key, raw)
  const original = inspect(key, doc)
  // Static batching happens in Blender. Keep empty attachment points, distinct
  // live materials and all seams. Weld only vertices with identical attributes.
  await doc.transform(
    prune({ keepLeaves: true }),
    weld(),
    dedup({ keepUniqueNames: true }),
    prune({ keepLeaves: true }),
  )
  const data = await io.writeBinary(doc)
  stdout.write(`Raw ${raw.length} bytes → `)
  return { data, entry: await publishable(key, data, original) }
}

let delivery = { version: 1, assets: {} }
if (check || selected.length) {
  try {
    delivery = JSON.parse(await readFile(manifest, 'utf8'))
  } catch (error) {
    if (check || error.code !== 'ENOENT') throw error
  }
  assert.equal(delivery.version, 1)
}
const files = new Map()
for (const key of keys) {
  assert(Object.hasOwn(models, key), `Unknown model: ${key}`)
  if (check) {
    const entry = delivery.assets[key]
    assert(entry && new RegExp(`^/models/${key}\\.[a-f0-9]{12}\\.glb$`).test(entry.url), `Missing or invalid ${key} URL`)
    const data = await readFile(`public${entry.url}`)
    assert.deepEqual(entry, await publishable(key, data), `${key}: stale manifest`)
  } else {
    const { data, entry } = await optimize(key)
    delivery.assets[key] = entry
    files.set(`public${entry.url}`, data)
  }
}
verifyBudget(delivery.assets)
if (!check) {
  await mkdir(output, { recursive: true })
  for (const [path, data] of files) await writeFile(path, data)
  // Publish the new index only after every model passes and is available.
  await writeFile(`${manifest}.tmp`, JSON.stringify(delivery, null, 2) + '\n')
  await rename(`${manifest}.tmp`, manifest)
}
