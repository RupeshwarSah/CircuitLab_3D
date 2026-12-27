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

type Verify = (source: Group) => boolean

async function load(url: string, verify: Verify) {
  // These assets are optional. Handle a failed request or parse before
  // React renders so a bad model can't propagate an error to the canvas.
  const gltf = await loader.loadAsync(url).catch(() => null)
  if (!gltf?.scene) return null
  if (verify(gltf.scene)) return gltf.scene
  disposeShared(gltf.scene)
  return null
}

/** Share in-flight loads and source geometry. The final release waits for a
 * pending load before disposing, even if the part was immediately deleted. */
export function acquireSource(url: string, verify: Verify) {
  const model = cache.get(url) ?? { users: 0, ready: load(url, verify) }
  cache.set(url, model)
  model.users++
  return {
    ready: model.ready,
    release() {
      model.users--
      void model.ready.then(source => {
        if (model.users === 0 && cache.get(url) === model) {
          cache.delete(url)
          if (source) disposeShared(source)
        }
      })
    },
  }
}

export function acquire(record: ModelEntry, kind: AssetKind) {
  return acquireSource(record.url, source => compatible(source, kind, record))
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
