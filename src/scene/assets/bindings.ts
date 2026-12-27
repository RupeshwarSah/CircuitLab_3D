import {
  Color, Mesh, MeshStandardMaterial, Object3D, Texture, Vector3, type Group, type Material,
} from 'three'
import type { Component } from '../../model/circuit'
import type { MeterState } from '../../sim/meter/contracts'

export type AssetKind = Exclude<Component['kind'], 'device'> | 'probe' | 'multimeter' | 'workbench'

export interface AssetProps {
  kind: AssetKind
  mode?: MeterState['mode']
  color?: string
  resistanceOhms?: number
  closed?: boolean
  glow?: number
  preview?: boolean
  invalid?: boolean
  selected?: boolean
}

type Point = [number, number, number]
export const anchors: Record<AssetKind, Record<string, Point>> = {
  resistor: { pin_a: [0, 0, 0], pin_b: [10.16, 0, 0] },
  switch: { pin_a: [0, 0, 0], pin_b: [5.08, 0, 0], switch_lever: [2.54, 3.9, 0] },
  led: { pin_anode: [0, 0, 0], pin_cathode: [2.54, 0, 0] },
  battery: { pin_positive: [23.5, 8.5, -6.35], pin_negative: [23.5, 8.5, 6.35] },
  probe: { probe_tip: [0, 0, 0], probe_tail: [0, 32, 0] },
  multimeter: {
    display: [0, 10.9, -20.5], dial_pivot: [0, 11.2, 5],
    jack_red: [9, 12, 28], jack_black: [-9, 12, 28],
  },
  workbench: {},
}

export function addAnchors(model: Group, kind: AssetKind) {
  for (const [name, point] of Object.entries(anchors[kind])) {
    const node = new Object3D()
    node.name = name
    node.position.set(...point)
    model.add(node)
  }
}

export function aligned(model: Group, kind: AssetKind, scale: number) {
  return Object.entries(anchors[kind]).every(([name, point]) => {
    const node = model.getObjectByName(name)
    if (!node) return false
    const position = node.getWorldPosition(new Vector3()).multiplyScalar(scale)
    return position.distanceTo(new Vector3(...point)) <= 0.05
  })
}

const digits = [
  '#191919', '#723421', '#c3241c', '#e77313', '#f6c420', '#228148',
  '#1753ba', '#8341a8', '#75777a', '#fafaf8',
]
const gold = '#c99e42'

/** Four-band code at two significant digits. Return a neutral unmarked body
 * for values outside the range of conventional multipliers. */
export function bandsFor(ohms: number) {
  const [mantissa, exponent] = ohms.toExponential(1).split('e')
  const multiplier = Number(exponent) - 1
  if (!(ohms > 0) || !Number.isFinite(ohms) || multiplier < -2 || multiplier > 9) {
    return Array<string>(4).fill('#debc88')
  }
  const value = Math.round(Number(mantissa) * 10)
  const multiple = multiplier === -2 ? '#bebfc0' : multiplier === -1 ? gold : digits[multiplier]!
  return [digits[Math.floor(value / 10)]!, digits[value % 10]!, multiple, gold]
}

function paintBands(mesh: Mesh, ohms: number) {
  const colors = bandsFor(ohms).map(tint => new Color(tint))
  const x = mesh.geometry.getAttribute('position')
  const color = mesh.geometry.getAttribute('color')
  for (let i = 0; i < x.count; i++) {
    const mm = x.getX(i) * 1000
    const tint = colors[mm < 3.6 ? 0 : mm < 4.7 ? 1 : mm < 6.25 ? 2 : 3]!
    color.setXYZ(i, tint.r, tint.g, tint.b)
  }
  color.needsUpdate = true
}

type Appearance = Partial<AssetProps>

function setMaterial(material: MeshStandardMaterial, props: Appearance) {
  switch (material.name) {
    case 'led_lens':
    case 'led_glow':
      material.emissive.set('#ff1806')
      material.emissiveIntensity = Math.min(1, Math.max(0, props.glow ?? 0)) * 3.5
      break
    case 'probe_grip':
      material.color.set(props.color === 'black' ? '#22252c' : props.color ?? '#d12719')
      break
  }
  if (props.preview) {
    material.transparent = true
    material.depthWrite = false
    material.opacity = 0.56
    material.color.lerp(new Color(props.invalid ? '#f22916' : '#08cfbb'), 0.62)
  } else if (props.selected) {
    material.color.lerp(new Color('#18ddc5'), 0.24)
  }
}

/** A clone owns its transforms. Only live materials and band colors need
 * private buffers. Everything else stays shared with the cached GLB. */
export function instantiate(source: Group, props: Appearance, imported: boolean) {
  const model = imported ? source.clone() : source
  if (imported) model.scale.multiplyScalar(1000)
  const owned = new Set<{ dispose(): void }>()
  model.traverse(node => {
    if (!(node instanceof Mesh)) return
    node.castShadow = !props.preview
    node.receiveShadow = true
    const material: Material = node.material
    if (!(material instanceof MeshStandardMaterial)) return
    if (material.name === 'bands') {
      node.geometry = node.geometry.clone()
      owned.add(node.geometry)
      paintBands(node, props.resistanceOhms ?? 1000)
    }
    if (props.preview || props.selected || ['led_lens', 'led_glow', 'probe_grip'].includes(material.name)) {
      const local = imported ? material.clone() : material
      if (imported) owned.add(local)
      node.material = local
      setMaterial(local, props)
    }
  })
  const lever = model.getObjectByName('switch_lever')
  if (lever) lever.rotation.x = props.closed ? -0.42 : 0.42
  const dial = model.getObjectByName('dial_pivot')
  if (dial) dial.rotation.y = { voltage: Math.PI / 2, resistance: 0, current: -Math.PI / 2 }[props.mode ?? 'voltage']
  return {
    model,
    dispose() {
      if (!imported) disposeShared(model)
      owned.forEach(item => item.dispose())
    },
  }
}

export function disposeShared(model: Group) {
  const resources = new Set<{ dispose(): void }>()
  model.traverse(node => {
    if (!(node instanceof Mesh)) return
    resources.add(node.geometry)
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
    for (const material of materials) {
      resources.add(material)
      for (const value of Object.values(material)) {
        if (value instanceof Texture) resources.add(value)
      }
    }
  })
  resources.forEach(item => item.dispose())
}
