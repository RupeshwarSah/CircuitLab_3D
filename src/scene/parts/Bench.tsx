import { memo, useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { holeById } from '../../board'
import { DeviceAsset, scopeJacks } from '../assets/DeviceAsset'
import { Cable } from '../wiring'

type Props = { probes: readonly (string | null)[]; batteryCount: number }
const tints = ['#ffc133', '#26262b', '#00d1cf', '#272933'] as const

export function SupplyDisplay({ voltage, current }: { voltage: number; current: number | null }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 448
    canvas.height = 272
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#a0e6d9'
    ctx.font = 'bold 42px monospace'
    ctx.fillText('DC    OUTPUT', 12, 48)
    ctx.font = 'bold 84px monospace'
    ctx.textAlign = 'right'
    ctx.fillText(
      voltage.toLocaleString('en-US', { maximumSignificantDigits: 5, minimumFractionDigits: 2 }) + ' V',
      431,
      146,
      415,
    )
    ctx.fillStyle = '#fcc353'
    const ma = current === null ? null : -current * 1000
    ctx.fillText(ma === null ? '— mA' : Number(ma.toPrecision(4)) + ' mA', 431, 244, 415)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [voltage, current])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[-6.6, 16.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[28, 17]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

// The physical screen identifies the connected leads. Full acquisition is in Scope.
function Connections({ probes }: Pick<Props, 'probes'>) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 432
    canvas.height = 288
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#e0edf7'
    ctx.font = 'bold 56px monospace'
    ctx.fillText('OSCILLOSCOPE', 12, 68)
    for (const i of [0, 1]) {
      const a = probes[2 * i]
      const b = probes[2 * i + 1]
      ctx.fillStyle = tints[i ? 2 : 0]
      ctx.font = 'bold 52px monospace'
      ctx.fillText(
        (i ? 'B  ' : 'A  ') + (a || b ? (a ?? '—') + ' / ' + (b ?? '—') : 'OPEN'),
        14,
        161 + i * 93,
        400,
      )
    }
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [probes])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[-6.3, 13.3, -3.1]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[27, 18]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

export const Bench = memo(function Bench({ probes, batteryCount }: Props) {
  const x = batteryCount > 1 ? 142 : 90
  return (
    <>
      <group position={[x, -8, -30]} userData={{ scope: true }}>
        <DeviceAsset model="scope" />
        <Connections probes={probes} />
      </group>
      {scopeJacks.map(([dx, dy, dz], i) => {
        const hole = holeById.get(probes[i] ?? '')
        if (!hole) return null
        const start = x + dx!
        return (
          <Cable
            key={i}
            color={tints[i]!}
            radius={0.52}
            from={[start, dy! - 8, dz! - 30]}
            via={[
              [start, 11, -12],
              [(start + hole.xMm) / 2, 12 + i, -2],
              [hole.xMm, 6, hole.yMm - 2],
            ]}
            to={[hole.xMm, 0, hole.yMm]}
          />
        )
      })}
    </>
  )
})
