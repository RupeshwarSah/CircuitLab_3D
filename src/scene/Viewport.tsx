import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { useEffect, memo, useMemo, useRef } from 'react'
import { Plane, Raycaster, Vector2, Vector3, type Object3D } from 'three'
import { nearestHole, type PlacementResult } from '../interaction'
import { findPart, holes, type Lab, type LabState } from '../lab/state'
import { CameraRig, Lighting, type CameraCommand } from './workbench'
import { Board } from './board'
import { Asset } from './assets'
import { holeById } from '../board'
import { batteryPosition, Components, Instruments, PartModel } from './parts'
import { Bench } from './parts/Bench'
import { Mat } from './Mat'
import { Jumper, Jumpers, LooseEnd, type WireCursor } from './wiring'

interface InputProps {
  lab: Lab
  onHover: (id: string | null) => void
}

// Resolve clicks separately from OrbitControls. The pick plane is in millimeters,
// so zooming and device pixel ratio cannot change the snapping tolerance.
function PointerInput({
  lab,
  onHover,
  wireAnchor,
  color,
}: InputProps & { wireAnchor: string | null; color: string }) {
  const { gl, camera, scene } = useThree()
  const wireCursor = useRef<WireCursor>(null)
  useEffect(() => {
    const canvas = gl.domElement
    const ray = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0), 0)
    const at = new Vector3()
    const cursor = new Vector2()
    let start: PointerEvent | null = null
    let onPlane = false
    function locate(e: PointerEvent) {
      const box = canvas.getBoundingClientRect()
      cursor.set((2 * (e.clientX - box.left)) / box.width - 1, 1 - (2 * (e.clientY - box.top)) / box.height)
      ray.setFromCamera(cursor, camera)
      onPlane = !!ray.ray.intersectPlane(plane, at) && at.distanceTo(camera.position) <= camera.far
      if (!onPlane) return null
      return nearestHole(at.x, at.z)
    }
    function move(e: PointerEvent) {
      if (e.buttons && (e.buttons !== 1 || !start)) return
      if (start && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 6) {
        start = null
        leave()
        return
      }
      const hole = locate(e)
      wireCursor.current?.point(onPlane ? at : null, hole)
      onHover(hole)
    }
    function begin(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) {
        start = null
        leave()
        return
      }
      start = e
      canvas.setPointerCapture(e.pointerId)
      canvas.closest<HTMLElement>('[role=application]')?.focus({ preventScroll: true })
    }
    function finish(e: PointerEvent) {
      if (!start || start.pointerId !== e.pointerId || e.button !== 0) return
      const distance = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY)
      start = null
      if (distance > 6) return
      const hole = locate(e)
      onHover(hole)
      const { tool, analysis } = lab.store.getState()
      if (tool === 'select' || tool === 'series') {
        const targets: Object3D[] = []
        scene.traverse((o) => {
          if (
            o.userData.partIds ||
            o.userData.part ||
            o.userData.probe ||
            o.userData.instrument ||
            o.userData.scope
          )
            targets.push(o)
        })
        const hit = ray.intersectObjects(targets, true)[0]
        if (hit?.instanceId !== undefined && hit.object.userData.partIds) {
          return lab.choose(hole, hit.object.userData.partIds[hit.instanceId])
        }
        let picked = hit?.object
        while (picked) {
          if (picked.userData.part) return lab.choose(hole, picked.userData.part)
          if (tool === 'select' && picked.userData.probe) return lab.startProbe(picked.userData.probe)
          if (tool === 'select' && picked.userData.scope) return lab.openScope()
          if (tool === 'select' && picked.userData.instrument) {
            return lab.changeMode(
              analysis.meter.mode === 'voltage'
                ? 'current'
                : analysis.meter.mode === 'current'
                  ? 'resistance'
                  : 'voltage',
            )
          }
          picked = picked.parent ?? undefined
        }
      }
      lab.choose(hole)
    }
    function cancel(e: PointerEvent) {
      if (e.type === 'pointercancel' || start?.pointerId === e.pointerId) {
        start = null
        lab.cancel()
      }
    }
    function leave() {
      wireCursor.current?.point(null, null)
      onHover(null)
    }
    function abort() {
      start = null
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') abort()
      if (e.key.startsWith('Arrow') || e.key === 'Enter') wireCursor.current?.point(null, null)
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', abort)
    canvas.addEventListener('pointerdown', begin)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', abort)
      canvas.removeEventListener('pointerdown', begin)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', finish)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('lostpointercapture', cancel)
    }
  }, [gl, camera, scene, onHover, lab])
  return wireAnchor ? <LooseEnd key={wireAnchor} ref={wireCursor} start={wireAnchor} color={color} /> : null
}

// A camera orbit does not change the stationary light or the object shadows.
// Update the shadow map on edits and on asynchronous GLB replacements.
function ShadowUpdates({ state }: { state: LabState }) {
  const last = useRef<{ ids: string; analysis: LabState['analysis'] } | null>(null)
  useFrame(({ scene, gl }) => {
    const casters: number[] = []
    scene.traverseVisible((object) => {
      if (object.castShadow) casters.push(object.id)
    })
    const ids = casters.join(',')
    gl.shadowMap.autoUpdate = false
    if (ids !== last.current?.ids || state.analysis !== last.current.analysis) {
      gl.shadowMap.needsUpdate = true
      last.current = { ids, analysis: state.analysis }
    }
  })
  return null
}

interface ViewportProps extends InputProps {
  state: LabState
  hovered: string | null
  preview: PlacementResult | null
  camera: CameraCommand
  onZoom: (zoom: number) => void
}

export const Viewport = memo(function Viewport({
  lab,
  state,
  camera,
  onZoom,
  onHover,
  hovered,
  preview,
}: ViewportProps) {
  const { analysis, selection, anchor } = state
  const document = analysis.document
  const selected = findPart(document, selection)
  const batteries = useMemo(() => document.components.filter((part) => part.kind === 'battery'), [document])
  const targets = useMemo(() => {
    if (!selected) return []
    if ('kind' in selected && selected.kind === 'battery') {
      const center = new Vector3(...batteryPosition(batteries.indexOf(selected)))
      center.y = 0
      return [center.clone().addScalar(12), center.clone().subScalar(12)]
    }
    return holes(selected).map((id) => {
      const hole = holeById.get(id)!
      return new Vector3(hole.xMm, 0, hole.yMm)
    })
  }, [batteries, selected])
  const command = preview?.command
  const invalid = !!preview?.error
  const highlights = preview?.holes ?? (anchor ? [anchor] : selected ? holes(selected) : [])
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false }}
      camera={{ position: [65, 300, 200], fov: 32 }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <color attach="background" args={['#202a32']} />
      <CameraRig command={camera} onZoom={onZoom} selection={targets} selecting={state.tool === 'select'} />
      <PointerInput
        lab={lab}
        onHover={onHover}
        wireAnchor={
          state.tool === 'wire' || (state.tool === 'move' && selected && !('kind' in selected))
            ? anchor
            : null
        }
        color={selected && !('kind' in selected) ? selected.color : state.wireColor}
      />
      <Lighting />
      <ShadowUpdates state={state} />
      <Mat />
      <Bench batteryCount={batteries.length} probes={state.scopeProbes} />
      <group position={[144, -8, batteries.length > 1 ? -85 : -47]} rotation={[0, -0.17, 0]}>
        <Asset kind="workbench" />
      </group>
      <Board hovered={hovered} invalid={invalid} selectedHoles={highlights} />
      <Components analysis={analysis} selected={selection} />
      <Jumpers wires={document.wires} selected={selection} />
      {command?.kind === 'putComponent' && (
        <PartModel
          part={command.component}
          index={batteries.filter((c) => c.id !== command.component.id).length}
          selected={false}
          current={null}
          preview
          invalid={invalid}
        />
      )}
      {command?.kind === 'putWire' && command.wire.start !== command.wire.end && (
        <Jumper wire={command.wire} preview invalid={invalid} />
      )}
      <Instruments analysis={analysis} />
    </Canvas>
  )
})
