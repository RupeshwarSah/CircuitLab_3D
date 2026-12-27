import { memo, useEffect, useMemo } from 'react'
import { Vector3, Quaternion, CanvasTexture, AdditiveBlending } from 'three'
import { holeById } from '../../board'
import { type Component, type MeterState } from '../../contracts'
import type { Analysis } from '../../lab/analysis'
import { branchCurrent } from '../../lab/analysis'
import { findPart } from '../../lab/state'
import { ledBrightness } from '../../sim/led'
import { Asset, BatchedParts } from '../assets'
import { anchors } from '../assets/bindings'
import { DeviceAsset } from '../assets/DeviceAsset'
import { SupplyDisplay } from './Bench'
import { registry } from '../../registry'
import { Cable } from '../wiring'
import { MeterDisplay } from '../../instruments/MeterDisplay'

type Point = [number, number, number]
const up = new Vector3(0, 1, 0)
const colors = { red: '#e8241b', black: '#202328' }

function point(hole: string): Point {
  const { xMm, yMm } = holeById.get(hole)!
  return [xMm, 0, yMm]
}

function offset(origin: Point, local: Point, yaw: number): Point {
  return new Vector3(...local)
    .applyAxisAngle(up, yaw)
    .add(new Vector3(...origin))
    .toArray()
}

function Glow({ intensity }: { intensity: number }) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,206,158,.98)')
    gradient.addColorStop(0.14, 'rgba(255,58,24,.9)')
    gradient.addColorStop(0.36, 'rgba(255,13,1,.4)')
    gradient.addColorStop(1, 'rgba(255,2,0,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    return new CanvasTexture(c)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={[1.27, 5.7, 0]} scale={[12, 12, 1]} raycast={() => {}}>
      <spriteMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={AdditiveBlending}
        opacity={Math.sqrt(intensity)}
      />
    </sprite>
  )
}

export function batteryPosition(index: number): Point {
  return [33 + (index % 2) * 57, -8, -29 - Math.floor(index / 2) * 50]
}

export const PartModel = memo(function PartModel({
  part,
  index,
  selected,
  current,
  preview = false,
  invalid = false,
}: {
  part: Component
  index: number
  selected: boolean
  current: number | null
  preview?: boolean
  invalid?: boolean
}) {
  const yaw = (-part.rotationDeg * Math.PI) / 180
  const style = { selected, preview, invalid }
  if (part.kind === 'battery') {
    const pos = batteryPosition(index)
    const turn = yaw + 0.12
    return (
      <group userData={{ part: part.id }}>
        <group position={pos} rotation={[0, turn, 0]}>
          <DeviceAsset model="battery" {...style} />
          {!preview && <SupplyDisplay voltage={part.voltageVolts} current={current} />}
        </group>
        {(['positive', 'negative'] as const).map((role, i) => {
          const pin = offset(pos, anchors.battery['pin_' + role]!, turn)
          const end = point(part.pins[role])
          const midX = (pin[0] + end[0]) / 2
          return (
            <Cable
              key={role}
              from={pin}
              to={end}
              via={[
                offset(pos, [32, 11, -6.35 + i * 12.7], turn),
                [pin[0] + 10 + i * 3, 8 + i, end[2] * 0.25 - 14 + i * 5],
                [midX + 4, 8 + i * 2, end[2] * 0.4 - 10 + i * 5],
                [end[0], 6, end[2] - 2],
              ]}
              color={i ? colors.black : colors.red}
              radius={0.83}
            />
          )
        })}
      </group>
    )
  }
  if (part.kind === 'device') {
    const anchor = part.pins[registry[part.model].pins[0]!.key]!
    const model = part.asset ?? part.model
    return (
      <group position={point(anchor)} rotation={[0, yaw, 0]} userData={{ part: part.id }}>
        <DeviceAsset key={model} model={model} wiper={part.params.position} {...style} />
      </group>
    )
  }
  const first = part.kind === 'led' ? part.pins.anode : part.pins.a
  const glow = part.kind === 'led' && !preview ? ledBrightness(current) : 0
  return (
    <group position={point(first)} rotation={[0, yaw, 0]} userData={{ part: part.id }}>
      {part.kind === 'resistor' && (
        <Asset kind="resistor" resistanceOhms={part.resistanceOhms} {...style} />
      )}
      {part.kind === 'switch' && <Asset kind="switch" closed={part.closed} {...style} />}
      {part.kind === 'led' && <Asset kind="led" glow={glow} {...style} />}
      {glow > 0 && <Glow intensity={glow} />}
      {glow > 0 && (
        <mesh position={[1.27, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.2, 24]} />
          <meshBasicMaterial color="#ff412b" transparent opacity={0.24 * glow} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
})

const instrument: Point = [201, -8, -5]
const meterTurn = -0.13

function probeHole(meter: MeterState, analysis: Analysis, color: keyof typeof colors) {
  if (meter.connection === 'probes') return meter[color]
  const part = findPart(analysis.document, meter.pin.componentId)
  if (!part || !('kind' in part)) return null
  return Object.entries(part.pins).find(([name]) => name === meter.pin.pin)?.[1] ?? null
}

function Probe({ color, hole }: { color: keyof typeof colors; hole: string | null }) {
  const red = color === 'red'
  const sign = red ? 1 : -1
  const pos: Point = hole ? point(hole) : [174 + sign * 3, -6, 38]
  const dir = (hole ? new Vector3(0.3 + sign * 0.4, 0.6, 1) : new Vector3(0.15, 0, 1)).normalize()
  const q = new Quaternion().setFromUnitVectors(up, dir)
  const end = new Vector3(...pos).addScaledVector(dir, 32)
  const jack = offset(instrument, anchors.multimeter['jack_' + color]!, meterTurn)
  const high = end.z < 55 || end.x < 165
  const via: Point[] = [
    [jack[0] + sign * 3, 7, jack[2] + 9],
    [203 + sign * 11, -5, 64 + sign * 6],
    [(end.x + 202) / 2, high ? 3 : -5, 80 + sign * 5],
    [end.x + dir.x * 8, end.y + dir.y * 6, end.z + dir.z * 8],
  ]
  return (
    <>
      <Cable from={jack} to={end.toArray()} via={via} color={colors[color]} radius={0.78} />
      <group position={pos} quaternion={q} userData={{ probe: color }}>
        <Asset kind="probe" color={colors[color]} />
      </group>
    </>
  )
}

export const Instruments = memo(function Instruments({ analysis }: { analysis: Analysis }) {
  const { meter, measurement, simulation } = analysis
  return (
    <>
      <group position={instrument} rotation={[0, meterTurn, 0]} userData={{ instrument: true }}>
        <Asset kind="multimeter" mode={meter.mode} />
        <MeterDisplay
          measurement={measurement}
          mode={meter.mode}
          meter={meter}
          solveId={simulation.solveId}
        />
      </group>
      <Probe color="red" hole={probeHole(meter, analysis, 'red')} />
      <Probe color="black" hole={probeHole(meter, analysis, 'black')} />
    </>
  )
})

export const Components = memo(function Components({
  analysis,
  selected,
}: {
  analysis: Analysis
  selected: string | null
}) {
  let slot = 0
  return (
    <>
      <BatchedParts parts={analysis.document.components} selected={selected} />
      {analysis.document.components
        .filter((p) => p.kind === 'battery' || p.kind === 'led' || p.kind === 'device')
        .map((part) => (
          <PartModel
            key={part.id}
            part={part}
            index={part.kind === 'battery' ? slot++ : 0}
            selected={part.id === selected}
            current={branchCurrent(analysis.simulation, part.id)}
          />
        ))}
    </>
  )
})
