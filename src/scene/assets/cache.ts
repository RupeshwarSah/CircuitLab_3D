import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Group } from 'three'
import { disposeShared, type AssetKind } from './bindings'
import { compatible, descriptor, getManifest, type ModelEntry } from './manifest'

const loader = new GLTFLoader()
interface Model {
  users: number
  ready: Promise<Group | null>
}

const cache = new Map<string, Model>()

async function load(record: ModelEntry, kind: AssetKind) {
  // These assets are optional. Handle a failed request or parse before
  // React renders so a bad model can't propagate an error to the canvas.
  const gltf = await loader.loadAsync(record.url).catch(() => null)
  if (!gltf?.scene) return null
  if (compatible(gltf.scene, kind, record)) return gltf.scene
  disposeShared(gltf.scene)
  return null
}

/** Share in-flight loads and source geometry. The final release waits for a
 * pending load before disposing, even if the part was immediately deleted. */
export function acquire(record: ModelEntry, kind: AssetKind) {
  const model = cache.get(record.url) ?? { users: 0, ready: load(record, kind) }
  cache.set(record.url, model)
  model.users++
  return {
    ready: model.ready,
    release() {
      model.users--
      void model.ready.then(source => {
        if (model.users === 0 && cache.get(record.url) === model) {
          cache.delete(record.url)
          if (source) disposeShared(source)
        }
      })
    },
  }
}

export function subscribe(kind: AssetKind, display: (model: Group) => void) {
  let active = true
  let request: ReturnType<typeof acquire> | undefined
  void getManifest().then(data => {
    if (!active) return
    const record = descriptor(data, kind)
    if (!record) return
    request = acquire(record, kind)
    return request.ready.then(source => {
      if (active && source) display(source)
    })
  })
  return () => {
    active = false
    request?.release()
  }
}
