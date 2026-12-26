import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Group, Vector3, type Mesh as ThreeMesh, type BufferGeometry, type MeshStandardMaterial } from 'three'
import { aligned, anchors, bandsFor, instantiate, type AssetKind } from './bindings'
import { fallback } from './fallback'
import { compatible, descriptor } from './manifest'

type Mesh = ThreeMesh<BufferGeometry, MeshStandardMaterial>

const manifest = JSON.parse(readFileSync('public/models/manifest.json', 'utf8'))
const loader = new GLTFLoader()

async function load(url: string) {
  const data = readFileSync('public' + url)
  const gltf = await loader.parseAsync(Uint8Array.from(data).buffer, '')
  return gltf.scene
}

describe('resistor attachment', () => {
  it.each([true, false])('aligns at all four rotations, imported=%s', async imported => {
    const props = { kind: 'resistor' } as const
    const source = imported ? await load(manifest.assets.resistor.url) : fallback(props)
    expect(aligned(source, props.kind, imported ? 1000 : 1)).toBe(true)
    const instance = instantiate(source, props, imported)
    const placement = new Group()
    placement.position.set(20, 0, 11)
    placement.add(instance.model)
    for (const [i, [x, z]] of [[10.16, 0], [0, 10.16], [-10.16, 0], [0, -10.16]].entries()) {
      placement.rotation.y = -i * Math.PI / 2
      const pin = (key: string) => instance.model.getObjectByName(key)!.getWorldPosition(new Vector3())
      expect(pin('pin_a').distanceTo(placement.position)).toBeLessThan(0.05)
      expect(pin('pin_b').distanceTo(new Vector3(20 + x!, 0, 11 + z!))).toBeLessThan(0.05)
    }
    instance.dispose()
  })
  it('assigns two significant digits, multiplier and tolerance', () => {
    expect(bandsFor(1000)).toEqual(['#723421', '#191919', '#c3241c', '#c99e42'])
    expect(bandsFor(290)).toEqual(['#c3241c', '#fafaf8', '#723421', '#c99e42'])
  })
})

describe('published models', () => {
  it.each(Object.keys(anchors) as AssetKind[])('%s has the required bindings in mm', async kind => {
    const record = descriptor(manifest, kind)!
    expect(record).not.toBeNull()
    const source = await load(record.url)
    expect(compatible(source, kind, record)).toBe(true)
    for (const imported of [true, false]) {
      const instance = instantiate(imported ? source : fallback({ kind }), { kind }, imported)
      expect(aligned(instance.model, kind, 1)).toBe(true)
      instance.dispose()
    }
  })

  it('isolates LED emission while sharing source geometry', async () => {
    const source = await load(manifest.assets.led.url)
    const on = instantiate(source, { kind: 'led', glow: 1 }, true)
    const off = instantiate(source, { kind: 'led' }, true)
    const lens = (group: Group) => group.getObjectByName('led_lens') as Mesh
    expect(lens(on.model).geometry).toBe(lens(off.model).geometry)
    expect(lens(on.model).material).not.toBe(lens(off.model).material)
    expect(lens(on.model).material.emissiveIntensity).toBeGreaterThan(1)
    expect(lens(off.model).material.emissiveIntensity).toBe(0)
    on.dispose()
    off.dispose()
  })

  it('moves the dial and lever independently of the cached originals', async () => {
    const source = await load(manifest.assets.multimeter.url)
    for (const [mode, angle] of [['voltage', Math.PI / 2], ['resistance', 0], ['current', -Math.PI / 2]] as const) {
      const meter = instantiate(source, { kind: 'multimeter', mode }, true)
      expect(meter.model.getObjectByName('dial_pivot')!.rotation.y).toBeCloseTo(angle, 6)
      meter.dispose()
    }
    expect(source.getObjectByName('dial_pivot')!.rotation.y).toBeCloseTo(0, 6)
    const toggle = await load(manifest.assets.switch.url)
    for (const closed of [true, false]) {
      const instance = instantiate(toggle, { kind: 'switch', closed }, true)
      expect(instance.model.getObjectByName('switch_lever')!.rotation.x).toBe(closed ? -0.42 : 0.42)
      instance.dispose()
    }
  })

  it('rejects incompatible assets, displaced contacts and nonlocal URLs', async () => {
    const source = await load(manifest.assets.resistor.url)
    const record = descriptor(manifest, 'resistor')!
    expect(compatible(source, 'switch', record)).toBe(false)
    source.getObjectByName('pin_b')!.position.x += 0.001
    expect(compatible(source, 'resistor', record)).toBe(false)
    expect(descriptor(null, 'resistor')).toBeNull()
    const resistor = { ...record, url: 'https://example.org/fake.glb' }
    expect(descriptor({ version: 1, assets: { resistor } }, 'resistor')).toBeNull()
  })
})
