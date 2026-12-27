import { useEffect, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Vector3, type Group } from 'three'
import { board } from '../../board'
import { registry, type DeviceModel } from '../../registry'
import { acquireSource } from './cache'
import { aligned, instantiate } from './bindings'
import models from '../../../assets/v2/metadata/models.json'

type Model = DeviceModel | 'scope' | 'battery'
export const scopeJacks = Object.values(models.scope.pins)

function terminals(model: Exclude<Model, 'battery'>) {
  if (model === 'scope') return scopeJacks
  return registry[model].pins.map((pin) => [pin.x * board.pitchMm, 0, pin.y * board.pitchMm])
}

export function alignedDevice(group: Group, model: Model) {
  if (model === 'battery') return aligned(group, 'battery', 1000)
  return terminals(model).every((coord, index) => {
    const node = group.getObjectByName((model === 'scope' ? 'jack_' : 'pin_') + index)
    if (!node) return false
    const position = node.getWorldPosition(new Vector3()).multiplyScalar(1000)
    return position.distanceTo(new Vector3(...coord)) < 0.01
  })
}

interface DeviceProps {
  model: Model
  wiper?: number | undefined
  selected?: boolean
  preview?: boolean
  invalid?: boolean
}

// Key by model so React never transfers a stale GLB to a new footprint.
export function DeviceAsset({
  model,
  wiper = 0.5,
  selected = false,
  preview = false,
  invalid = false,
}: DeviceProps) {
  const [source, setSource] = useState<Group | null>(null)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    let active = true
    const url = model === 'scope' || model === 'battery' ? models[model].url : registry[model].asset
    const request = acquireSource(url, (group) => alignedDevice(group, model))
    void request.ready.then((group) => {
      if (active) setSource(group)
    })
    return () => {
      active = false
      request.release()
    }
  }, [model])
  const instance = useMemo(() => {
    if (!source) return null
    const instance = instantiate(source, { selected, preview, invalid }, true)
    const shaft = instance.model.getObjectByName('wiper')
    if (shaft) shaft.rotation.y = (0.5 - wiper) * Math.PI * 1.5
    return instance
  }, [source, selected, preview, invalid, wiper])
  useEffect(() => {
    invalidate()
    return instance?.dispose
  }, [instance, invalidate])
  if (instance) return <primitive object={instance.model} dispose={null} />
  // Keep a visible, pickable footprint even when the model cannot be fetched.
  if (model === 'battery')
    return (
      <mesh position={[-1.5, 8, 0]}>
        <boxGeometry args={[44, 16, 26]} />
        <meshStandardMaterial color="#344854" />
      </mesh>
    )
  const pins = terminals(model)
  const span = pins.at(-1)![0]!
  return (
    <group>
      <mesh position={model === 'scope' ? [0, 6, 0] : [span / 2, 2.5, 0]}>
        <boxGeometry args={model === 'scope' ? [45, 12, 32] : [span + 1.5, 3, 3]} />
        <meshStandardMaterial color={invalid ? '#ea3321' : selected || preview ? '#168276' : '#1e3951'} />
      </mesh>
      {model !== 'scope' &&
        pins.map(([x, , z], i) => (
          <mesh key={i} position={[x!, 0.5, z!]}>
            <cylinderGeometry args={[0.22, 0.22, 2, 8]} />
            <meshStandardMaterial color="#ced1d6" />
          </mesh>
        ))}
    </group>
  )
}
