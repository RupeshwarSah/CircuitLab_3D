import { useCallback, useLayoutEffect, useRef, type ComponentRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { MathUtils, MOUSE, TOUCH, PerspectiveCamera } from 'three'
import { fieldOfView, fitDistance, focus, initialDirection, topDirection } from './framing'

export { Lighting } from './Lighting'

export interface CameraCommand {
  type: 'fit' | 'top' | 'zoom-in' | 'zoom-out' | 'orbit-left' | 'orbit-right'
  id: number
}

interface CameraRigProps {
  command?: CameraCommand | undefined
  onZoom?: ((factor: number) => void) | undefined
}

type Controls = ComponentRef<typeof OrbitControls>

// Single taps and left clicks belong to the editor.
const buttons = { MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }
const touches = { TWO: TOUCH.DOLLY_PAN }

function setView(controls: Controls, aspect: number, top: boolean) {
  const direction = top ? topDirection : initialDirection
  // Drain residual inertia so a fit command during an orbit stops precisely.
  controls.enableDamping = false
  controls.update()
  controls.enableDamping = true
  controls.target.copy(focus)
  controls.object.position.copy(focus).addScaledVector(direction, fitDistance(aspect, direction))
  controls.update()
}

function runCommand(controls: Controls, aspect: number, type: CameraCommand['type']) {
  switch (type) {
    case 'fit':
    case 'top':
      setView(controls, aspect, type === 'top')
      break
    case 'zoom-in':
    case 'zoom-out':
      controls.setScale(type === 'zoom-in' ? 1 / 1.25 : 1.25)
      controls.update()
      break
    case 'orbit-left':
    case 'orbit-right':
      controls.setAzimuthalAngle(
        controls.getAzimuthalAngle() + MathUtils.degToRad(type === 'orbit-left' ? -15 : 15),
      )
      break
  }
}

export function CameraRig({ command, onZoom }: CameraRigProps) {
  const controlsRef = useRef<Controls>(null)
  const lastZoom = useRef(0)
  const previousAspect = useRef(0)
  const lastCommand = useRef<number | undefined>(undefined)
  const aspect = useThree(({ size }) => size.width / size.height)
  const invalidate = useThree(state => state.invalidate)
  const distance = fitDistance(aspect)

  const onChange = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    // Move target and camera together when a pan crosses the edge of the mat.
    const { target, object } = controls
    const dx = MathUtils.clamp(target.x, -15, 225) - target.x
    const dz = MathUtils.clamp(target.z, -60, 85) - target.z
    if (dx || dz) {
      target.x += dx
      target.z += dz
      object.position.x += dx
      object.position.z += dz
      object.updateMatrixWorld()
    }
    const factor = Math.round(100 * distance / controls.getDistance()) / 100
    if (factor !== lastZoom.current) {
      lastZoom.current = factor
      onZoom?.(factor)
    }
  }, [distance, onZoom])

  useLayoutEffect(() => {
    const controls = controlsRef.current
    if (!controls || !(controls.object instanceof PerspectiveCamera)) return
    const camera = controls.object
    if (previousAspect.current === 0) {
      camera.fov = fieldOfView
      camera.near = 0.5
      camera.far = 4000
      camera.updateProjectionMatrix()
      setView(controls, aspect, false)
    } else if (aspect !== previousAspect.current) {
      // Resize around the current view, including the narrower top projection.
      const direction = camera.position.clone().sub(controls.target).normalize()
      controls.setScale(fitDistance(aspect, direction) / fitDistance(previousAspect.current, direction))
      controls.update()
    }
    previousAspect.current = aspect
    if (command && command.id !== lastCommand.current) {
      lastCommand.current = command.id
      runCommand(controls, aspect, command.type)
    }
    onChange()
    invalidate()
  }, [aspect, command, invalidate, onChange])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.2}
      screenSpacePanning={false}
      zoomToCursor
      zoomSpeed={2.25}
      rotateSpeed={0.42}
      minDistance={44}
      maxDistance={distance * 1.65}
      minAzimuthAngle={-1.45}
      maxAzimuthAngle={1.45}
      maxPolarAngle={1.05}
      mouseButtons={buttons}
      touches={touches}
      onChange={onChange}
    />
  )
}
