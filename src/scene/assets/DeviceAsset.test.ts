import { readFileSync } from 'node:fs'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { board, holeById } from '../../board'
import { pinPosition } from '../../model'
import { models, registry } from '../../registry'
import metadata from '../../../assets/v2/metadata/models.json'
import { alignedDevice } from './DeviceAsset'
import { instantiate } from './bindings'

async function load(url: string) {
  const data = readFileSync('public' + url)
  return (await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '')).scene
}

it('keeps every scope jack at the end of its cable', async () => {
  expect(alignedDevice(await load(metadata.scope.url), 'scope')).toBe(true)
})

it('matches DC supply jacks to the legacy connection points', async () => {
  expect(alignedDevice(await load(metadata.battery.url), 'battery')).toBe(true)
})

it.each(models)('mounts %s at the registered sockets at each quarter-turn', async (model) => {
  const { pins, asset } = registry[model]
  expect(metadata[model].url).toBe(asset)
  const source = await load(asset)
  expect(alignedDevice(source, model)).toBe(true)
  const origin = holeById.get('A17')!
  const group = new Group()
  group.position.set(origin.xMm, 0, origin.yMm)
  const instance = instantiate(source, { selected: true }, true)
  group.add(instance.model)
  for (const yaw of [0, 90, 180, 270] as const) {
    group.rotation.y = (-yaw * Math.PI) / 180
    pins.forEach((pin, i) => {
      const expected = pinPosition(pin, origin, yaw, board.pitchMm)
      const actual = group.getObjectByName('pin_' + i)!.getWorldPosition(new Vector3())
      expect(actual.distanceTo(new Vector3(expected.xMm, 0, expected.yMm))).toBeLessThan(0.01)
    })
  }
  instance.dispose()
})
