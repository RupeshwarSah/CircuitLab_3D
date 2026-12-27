import { useEffect, useRef, type ComponentRef, type RefObject } from 'react'
import type { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Plane, Raycaster, Vector2, Vector3 } from 'three'

type Controls = ComponentRef<typeof OrbitControls>

// OrbitControls in three-stdlib applies a fixed step per wheel event, even
// for tiny trackpad deltas. Interpolate the distance on the demand loop
// while keeping the same point on the work plane beneath the cursor.
export function useWheelZoom(ref: RefObject<Controls | null>, commandId: number) {
  const goal = useRef<{ distance: number; pivot: Vector3 } | null>(null)
  const { gl, invalidate } = useThree()

  useEffect(() => {
    const canvas = gl.domElement
    const ray = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0))
    const pointer = new Vector2()
    function wheel(event: WheelEvent) {
      const controls = ref.current
      if (!controls || !controls.enabled || !controls.enableZoom) return
      event.preventDefault()
      event.stopPropagation()
      const box = canvas.getBoundingClientRect()
      pointer.set(
        ((event.clientX - box.left) * 2) / box.width - 1,
        1 - ((event.clientY - box.top) * 2) / box.height,
      )
      ray.setFromCamera(pointer, controls.object)
      plane.constant = -controls.target.y
      // Rays near the horizon can intersect kilometers away or miss entirely.
      const pivot = controls.target.clone()
      if (ray.ray.direction.y < -0.24) ray.ray.intersectPlane(plane, pivot)
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.height : 1
      const delta = MathUtils.clamp(event.deltaY * unit * 0.0016, -0.4, 0.4)
      const current = goal.current?.distance ?? controls.getDistance()
      const distance = MathUtils.clamp(
        current * Math.exp(delta),
        controls.minDistance,
        controls.maxDistance,
      )
      goal.current = { distance, pivot }
      invalidate()
    }
    function stop() {
      goal.current = null
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    canvas.addEventListener('pointerdown', stop)
    return () => {
      stop()
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('pointerdown', stop)
    }
  }, [gl, invalidate, ref, commandId])

  useFrame((_, dt) => {
    const controls = ref.current
    const zoom = goal.current
    if (!controls || !zoom) return
    const current = controls.getDistance()
    const distance = MathUtils.damp(current, zoom.distance, 20, Math.min(dt, 0.05))
    const done = Math.abs(distance - zoom.distance) < 0.005
    const scale = (done ? zoom.distance : distance) / current
    controls.target.lerp(zoom.pivot, 1 - scale)
    controls.object.position.lerp(zoom.pivot, 1 - scale)
    if (done) goal.current = null
    else invalidate()
  }, -2)
}
