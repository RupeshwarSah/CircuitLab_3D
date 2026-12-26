import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Measurement, MeterState, SolveId } from '../contracts'
import { currentReading, formatReading, modes, type MeterMode } from './readout'

interface MeterDisplayProps {
  mode: MeterMode
  measurement: Measurement | null
  meter?: MeterState
  solveId?: SolveId
}

function drawLcd(mode: MeterMode, reading: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 560
  canvas.height = 208
  const context = canvas.getContext('2d')
  if (!context) return null

  context.fillStyle = '#132724'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#9bdcc5'
  context.font = '600 35px sans-serif'
  context.fillText(modes[mode].name.toUpperCase(), 22, 46)
  context.textAlign = 'right'
  context.fillText('AUTO', 535, 46)
  context.fillStyle = '#aaffd8'
  context.font = 'bold 120px monospace'
  context.fillText(reading, 535, 174, 514)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Mount as a sibling of the meter asset in its millimeter coordinate system. */
export function MeterDisplay({ measurement, mode, meter, solveId }: MeterDisplayProps) {
  const result = measurement && currentReading(measurement, meter ?? measurement.meter, solveId)
  const text = formatReading(result, mode)
  const texture = useMemo(() => drawLcd(mode, text), [mode, text])
  useEffect(() => () => texture?.dispose(), [texture])
  if (!texture) return null

  return (
    <mesh position={[0, 10.96, -20.5]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
      <planeGeometry args={[35, 13]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}
