import { memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { useThree } from '@react-three/fiber'
import { Matrix4, Vector2, type InstancedMesh, type Mesh, type Vector3 } from 'three'
import { holeById } from '../../board'
import type { Wire } from '../../model/circuit'
import { cableRoute, jacketStart, jumperRoute, jumperSpan, type XYZ } from './path'

interface CableProps {
  from: XYZ
  to: XYZ
  color: string
  via?: readonly XYZ[]
  radius?: number
}

interface JumperProps {
  wire: Wire
  selected?: boolean
  preview?: boolean
  invalid?: boolean
}

const jacketRadius = 0.63
const straight: readonly XYZ[] = []

function Insulation({
  route,
  color,
  radius,
  selected,
  preview,
  invalid,
}: {
  route: NonNullable<ReturnType<typeof cableRoute>>
  color: string
  radius: number
  selected: boolean
  preview: boolean
  invalid: boolean
}) {
  const tint = invalid ? '#fc3526' : color
  return (
    <mesh castShadow={!preview} receiveShadow>
      <tubeGeometry args={[route.path, route.segments, radius, 8, false]} />
      <meshStandardMaterial
        color={tint}
        toneMapped={false}
        roughness={0.39}
        emissive={selected && !invalid ? '#1489ff' : tint}
        emissiveIntensity={invalid || selected ? 0.45 : 0.045}
        transparent={preview}
        opacity={preview ? 0.6 : 1}
        depthWrite={!preview}
      />
    </mesh>
  )
}

// Turn a fine metal pin and its crimped shoulder together, then instance both ends.
const pinProfile = [
  new Vector2(0.28, -0.9),
  new Vector2(0.28, 0.62),
  new Vector2(0.33, 0.69),
  new Vector2(0.54, 0.73),
  new Vector2(jacketRadius, jacketStart),
]

function Terminals({ wires, preview }: { wires: readonly Wire[]; preview: boolean }) {
  const pins = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = pins.current!
    const matrix = new Matrix4()
    let index = 0
    for (const wire of wires) {
      const a = holeById.get(wire.start)
      const b = holeById.get(wire.end)
      if (!a || !b || a === b) continue
      mesh.setMatrixAt(index++, matrix.makeTranslation(a.xMm, 0, a.yMm))
      mesh.setMatrixAt(index++, matrix.makeTranslation(b.xMm, 0, b.yMm))
    }
    mesh.count = index
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [wires])

  return (
    <instancedMesh name="jumper-tips" ref={pins} args={[undefined, undefined, wires.length * 2]}>
      <latheGeometry args={[pinProfile, 8]} />
      <meshStandardMaterial
        color="#dbd2bf"
        metalness={0.78}
        roughness={0.3}
        transparent={preview}
        opacity={preview ? 0.6 : 1}
        depthWrite={!preview}
      />
    </instancedMesh>
  )
}

const Jacket = memo(function Jacket({
  wire,
  selected = false,
  preview = false,
  invalid = false,
}: JumperProps) {
  const { start, end, bends } = wire
  const route = useMemo(() => jumperRoute({ start, end, bends }), [start, end, bends])
  if (!route) return null
  return (
    <Insulation
      route={route}
      color={wire.color}
      radius={jacketRadius}
      selected={selected}
      preview={preview}
      invalid={invalid}
    />
  )
})

export const Jumpers = memo(function Jumpers({
  wires,
  selected,
}: {
  wires: readonly Wire[]
  selected: string | null
}) {
  if (!wires.length) return null
  return (
    <>
      {wires.map((wire) => (
        <group key={wire.id} name={wire.id} userData={{ part: wire.id }}>
          <Jacket wire={wire} selected={selected === wire.id} />
        </group>
      ))}
      <Terminals wires={wires} preview={false} />
    </>
  )
})

export const Jumper = memo(function Jumper(props: JumperProps) {
  return (
    <group name={props.wire.id}>
      <Jacket {...props} />
      <Terminals wires={[props.wire]} preview={props.preview ?? false} />
    </group>
  )
})

export interface WireCursor {
  point: (position: Vector3 | null, socket: string | null) => void
}

// A wire follows the pointer across the trench and gaps, then snaps to a
// validated contact. Only a completed two-socket command can change the circuit.
export function LooseEnd({ start, color, ref }: { start: string; color: string; ref: Ref<WireCursor> }) {
  const tip = useRef<Mesh>(null)
  const invalidate = useThree((state) => state.invalidate)
  const [span, setSpan] = useState<ReturnType<typeof jumperSpan>>(null)
  useImperativeHandle(
    ref,
    () => ({
      point(position, socket) {
        const anchor = holeById.get(start)
        const marker = tip.current
        if (!anchor || !marker) return
        marker.visible = !!position
        if (position) marker.position.set(position.x, 0.32, position.z)
        setSpan(position && !socket ? jumperSpan(anchor, { xMm: position.x, yMm: position.z }) : null)
        invalidate()
      },
    }),
    [start, invalidate],
  )
  return (
    <group name="wire-guide">
      <mesh ref={tip} visible={false} rotation-x={-Math.PI / 2} renderOrder={5}>
        <ringGeometry args={[1.42, 1.69, 28]} />
        <meshBasicMaterial
          color="#ffb939"
          transparent
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      {span && (
        <Insulation
          route={span}
          color={color}
          radius={jacketRadius}
          selected={false}
          preview
          invalid={false}
        />
      )}
    </group>
  )
}

export const Cable = memo(function Cable({ from, to, color, via = straight, radius = 0.72 }: CableProps) {
  const route = useMemo(() => cableRoute(from, to, via), [from, to, via])
  if (!route) return null
  return (
    <Insulation
      route={route}
      color={color}
      radius={radius}
      selected={false}
      preview={false}
      invalid={false}
    />
  )
})
