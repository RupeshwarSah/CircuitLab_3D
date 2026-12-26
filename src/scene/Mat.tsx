import { memo, useEffect, useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// A tile of the antistatic cutting mat. One fine square spans five millimeters.
function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#28323a'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let n = 0; n <= 20; n++) {
    const a = n * 51.2
    ctx.strokeStyle = n % 5 === 0 ? '#45535b' : '#34414a'
    ctx.lineWidth = n % 5 === 0 ? 1.85 : 1.2
    ctx.beginPath()
    ctx.moveTo(a, 0)
    ctx.lineTo(a, 1024)
    ctx.moveTo(0, a)
    ctx.lineTo(1024, a)
    ctx.stroke()
    if (n % 5 === 0) {
      for (let k = 0; k <= 4; k++) {
        const z = k * 256
        ctx.fillStyle = '#728087'
        ctx.fillRect(a - 9, z - 1, 18, 2)
        ctx.fillRect(a - 1, z - 9, 2, 18)
      }
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  texture.repeat.set(16, 16)
  return texture
}

export const Mat = memo(function Mat() {
  const texture = useMemo(surface, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[1600, 1600]} />
      <meshStandardMaterial map={texture} roughness={0.93} metalness={0} />
    </mesh>
  )
})
