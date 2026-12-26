import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Mesh } from 'three'
import { acquire } from './cache'
import { descriptor } from './manifest'

const manifest = JSON.parse(readFileSync('public/models/manifest.json', 'utf8'))
const record = descriptor(manifest, 'resistor')!

afterEach(() => {
  vi.restoreAllMocks()
})

it('shares one in-flight model and disposes after the last release', async () => {
  const data = readFileSync('public' + record.url)
  const result = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '')
  const mesh = result.scene.getObjectByName('bands') as Mesh
  const dispose = vi.spyOn(mesh.geometry, 'dispose')
  const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(result)
  const first = acquire(record, 'resistor')
  const second = acquire(record, 'resistor')
  first.release()
  expect(await second.ready).toBe(result.scene)
  expect(load).toHaveBeenCalledTimes(1)
  expect(dispose).not.toHaveBeenCalled()
  second.release()
  await Promise.resolve()
  expect(dispose).toHaveBeenCalledTimes(1)
})

it('resolves a failed load as a missing model, then allows retry', async () => {
  const loader = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('corrupt glTF'))
  for (let i = 0; i < 2; i++) {
    const request = acquire(record, 'resistor')
    await expect(request.ready).resolves.toBeNull()
    request.release()
    await Promise.resolve()
  }
  expect(loader).toHaveBeenCalledTimes(2)
})
