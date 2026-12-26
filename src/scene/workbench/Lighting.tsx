import { useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Object3D, PMREMGenerator, type Scene, type WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { focus } from './framing'

// Generate a small local reflection map once per canvas. It adds shape to
// polished metal and plastic without an HDR download or a live cube camera.
function installReflections(renderer: WebGLRenderer, scene: Scene) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return
  const previous = scene.environment
  const intensity = scene.environmentIntensity
  const room = new RoomEnvironment()
  const generator = new PMREMGenerator(renderer)
  const map = generator.fromScene(room, 0, 0.1, 100, { size: 64 })
  room.dispose()
  generator.dispose()
  scene.environment = map.texture
  scene.environmentIntensity = 0.42
  return () => {
    scene.environment = previous
    scene.environmentIntensity = intensity
    map.dispose()
  }
}

export function Lighting() {
  const gl = useThree(state => state.gl)
  const scene = useThree(state => state.scene)
  const target = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => installReflections(gl, scene), [gl, scene])

  return (
    <>
      <primitive object={target} position={focus} />
      <hemisphereLight args={['#eef6ff', '#82756a', 1.05]} />
      <directionalLight
        target={target}
        position={[-42, 225, -70]}
        color="#ffebd1"
        intensity={2.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-144}
        shadow-camera-right={144}
        shadow-camera-bottom={-144}
        shadow-camera-top={144}
        shadow-camera-near={40}
        shadow-camera-far={510}
        shadow-normalBias={0.045}
        shadow-bias={-0.00009}
        shadow-radius={3}
      />
      <directionalLight target={target} position={[225, 90, 110]} color="#c2deff" intensity={0.62} />
    </>
  )
}
