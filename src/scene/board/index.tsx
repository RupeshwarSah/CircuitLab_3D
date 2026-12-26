import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { type InstancedMesh, Matrix4 } from 'three'
import { board, holeById } from '../../board'
import { moldBoard, placeSockets, socketGeometry } from './geometry'
import { screenPrint } from './printing'

interface BoardProps {
  hovered: string | null
  selectedHoles: readonly string[]
  invalid: boolean
}

const { widthMm: width, heightMm: depth, holes } = board
const centerX = width / 2
const centerZ = depth / 2

const Mold = memo(function Mold() {
  const shell = useMemo(() => moldBoard(board), [])
  const texture = useMemo(() => screenPrint(), [])
  const socket = useMemo(() => socketGeometry(), [])
  const sockets = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    placeSockets(sockets.current!, holes)
  }, [])
  useEffect(() => () => {
    texture.dispose()
    shell.dispose()
    socket.dispose()
  }, [shell, socket, texture])

  return (
    <group name="breadboard">
      <mesh position={[centerX, -7.67, centerZ]} castShadow>
        <boxGeometry args={[width - 1, 0.66, depth - 1]} />
        <meshStandardMaterial color="#6d695f" />
      </mesh>
      <mesh position={[centerX, -4.4, centerZ]} receiveShadow>
        <boxGeometry args={[width - 0.7, 6, 4.1]} />
        <meshStandardMaterial color="#b5ad9d" roughness={0.87} />
      </mesh>
      <mesh geometry={shell} castShadow receiveShadow>
        <meshStandardMaterial map={texture} roughness={0.59} />
      </mesh>
      <instancedMesh name="sockets" ref={sockets} args={[socket, undefined, holes.length]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </instancedMesh>
    </group>
  )
})

function Highlights({ ids, color, radius }: { ids: readonly string[], color: string, radius: number }) {
  const rings = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = rings.current!
    const transform = new Matrix4()
    let count = 0
    for (const id of ids) {
      const hole = holeById.get(id)
      if (!hole) continue
      transform.makeRotationX(-Math.PI / 2).setPosition(hole.xMm, 0.15, hole.yMm)
      mesh.setMatrixAt(count++, transform)
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [ids, radius])
  return (
    <instancedMesh ref={rings} args={[undefined, undefined, ids.length]}>
      <ringGeometry args={[0.8, radius, 28]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  )
}

export function Board({ hovered, selectedHoles, invalid }: BoardProps) {
  const target = hovered ? holeById.get(hovered) : undefined
  const groupId = target?.groupId
  const strip = useMemo(() => {
    if (!groupId) return null
    const group = holes.filter(hole => hole.groupId === groupId)
    const xs = group.map(hole => hole.xMm)
    const zs = group.map(hole => hole.yMm)
    const left = Math.min(...xs)
    const top = Math.min(...zs)
    const dx = Math.max(...xs) - left
    const dz = Math.max(...zs) - top
    return { x: left + dx / 2, z: top + dz / 2, dx, dz, ids: group.map(hole => hole.id) }
  }, [groupId])
  const selected = selectedHoles.filter(id => id !== hovered)
  const connected = strip?.ids.filter(id => id !== hovered && !selected.includes(id)) ?? []
  return (
    <group>
      <Mold />
      {strip && (
        <mesh position={[strip.x, 0.08, strip.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[strip.dx + 2.36, strip.dz + 2.36]} />
          <meshBasicMaterial color="#18dcbb" toneMapped={false} transparent opacity={0.24} depthWrite={false} />
        </mesh>
      )}
      {connected.length > 0 && <Highlights ids={connected} color="#039e91" radius={1.08} />}
      {selected.length > 0 && <Highlights ids={selected} color={invalid ? '#e5362e' : '#1473de'} radius={1.21} />}
      {target && <Highlights ids={[target.id]} color={invalid ? '#f53921' : '#04dfbc'} radius={1.28} />}
    </group>
  )
}
