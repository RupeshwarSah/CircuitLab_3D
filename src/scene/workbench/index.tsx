import { useCallback, useLayoutEffect, useRef, type ComponentRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { MathUtils, MOUSE, TOUCH, PerspectiveCamera, type Vector3 } from 'three'
import { fieldOfView, fitDistance, focus, selectionFrame, views, type View } from './framing'

import { useWheelZoom } from './useWheelZoom'

export { Lighting } from './Lighting'

export interface CameraCommand {
  type: View | 'focus' | 'zoom-in' | 'zoom-out' | 'orbit-left' | 'orbit-right'
  id: number
}

interface CameraRigProps {
  command: CameraCommand
  selecting: boolean
  selection: readonly Vector3[]
  onZoom?: ((factor: number) => void) | undefined
}

type Controls = ComponentRef<typeof OrbitControls>

// Single taps and left clicks belong to the editor.
const buttons = { MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }
const selectButtons = { ...buttons, LEFT: MOUSE.ROTATE }
const touches = { TWO: TOUCH.DOLLY_PAN }

const selectTouches = { ...touches, ONE: TOUCH.ROTATE }

function positionCamera(controls: Controls, direction: Vector3, target: Vector3, distance: number) {
  // Drain residual inertia so a fit command during an orbit stops precisely.
  controls.enableDamping = false
  controls.update()
  controls.enableDamping = true
  controls.target.copy(target)
  controls.object.position.copy(target).addScaledVector(direction, distance)
  controls.update()
}

function runCommand(
  controls: Controls,
  aspect: number,
  type: CameraCommand['type'],
  selection: readonly Vector3[],
) {
  switch (type) {
    case 'focus':
      if (selection.length) {
        const { target, distance } = selectionFrame(selection, aspect)
        const direction = controls.object.position.clone().sub(controls.target).normalize()
        positionCamera(controls, direction, target, distance)
      }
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
    default:
      positionCamera(controls, views[type], focus, fitDistance(aspect, views[type]))
  }
}

export function CameraRig({ command, onZoom, selecting, selection }: CameraRigProps) {
  const controlsRef = useRef<Controls>(null)
  useWheelZoom(controlsRef, command.id)
  const lastZoom = useRef(0)
  const previousAspect = useRef(0)
  const lastCommand = useRef<number | undefined>(undefined)
  const aspect = useThree(({ size }) => size.width / size.height)
  const invalidate = useThree((state) => state.invalidate)
  const distance = fitDistance(aspect)

  const onChange = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    const factor = Math.round((100 * distance) / controls.getDistance()) / 100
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
    } else if (aspect !== previousAspect.current) {
      // Resize around the current view, including the narrower top projection.
      const direction = camera.position.clone().sub(controls.target).normalize()
      controls.setScale(fitDistance(aspect, direction) / fitDistance(previousAspect.current, direction))
      controls.update()
    }
    previousAspect.current = aspect
    if (command.id !== lastCommand.current) {
      lastCommand.current = command.id
      runCommand(controls, aspect, command.type, selection)
    }
    onChange()
    invalidate()
  }, [aspect, command, invalidate, onChange, selection])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.24}
      screenSpacePanning={false}
      zoomSpeed={1.8}
      rotateSpeed={0.6}
      minDistance={28}
      maxDistance={distance * 2.5}
      maxPolarAngle={MathUtils.degToRad(84)}
      mouseButtons={selecting ? selectButtons : buttons}
      touches={selecting ? selectTouches : touches}
      onChange={onChange}
    />
  )
}
