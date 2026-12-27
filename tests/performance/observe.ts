import { expect, type Page } from '@playwright/test'
import type { InstancedMesh, WebGLRenderer } from 'three'

interface Frame {
  time: number
  calls: number
  triangles: number
  shadowCalls: number
  shadowTriangles: number
  textures: number
  geometries: number
}

interface LabMonitor {
  frames: Frame[]
  gpu: string
  memory: () => { textures: number, geometries: number }
  scope: () => { x: number, y: number } | null
  camera: () => { yaw: number, polar: number }
  wires: () => string[]
  sockets: () => { id: string, x: number, y: number, z: number }[]
}

declare global {
  interface Window {
    __THREE_DEVTOOLS__: EventTarget
    labMonitor: LabMonitor
  }
}

// Observe Three's own counters on the test page. No runtime instrumentation,
// forced rendering, GPU readback, or application-state access is required.
export async function observeWorkbench(page: Page) {
  await page.addInitScript(() => {
    const monitor: LabMonitor = {
      frames: [], gpu: '', sockets: () => [], wires: () => [], scope: () => null,
      camera: () => ({ yaw: 0, polar: 0 }), memory: () => ({ textures: 0, geometries: 0 }),
    }
    window.labMonitor = monitor
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', event => {
      const renderer = (event as CustomEvent<WebGLRenderer>).detail
      if (!('isWebGLRenderer' in renderer)) return
      const gl = renderer.getContext()
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      monitor.gpu = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
      const { info, shadowMap } = renderer
      monitor.memory = () => ({ ...info.memory })
      const draw = renderer.render.bind(renderer)
      const shadow = shadowMap.render.bind(shadowMap)
      let shadowCalls = 0
      let shadowTriangles = 0
      // Three resets info after shadows, immediately before the main pass.
      shadowMap.render = (...args) => {
        const { calls, triangles } = info.render
        shadow(...args)
        shadowCalls = info.render.calls - calls
        shadowTriangles = info.render.triangles - triangles
      }
      renderer.render = (scene, camera) => {
        const time = performance.now()
        draw(scene, camera)
        const sockets = scene.getObjectByName('sockets') as InstancedMesh | undefined
        if (!sockets?.isInstancedMesh || renderer.getRenderTarget() !== null) return
        monitor.frames.push({
          time, calls: info.render.calls, triangles: info.render.triangles,
          shadowCalls, shadowTriangles, ...info.memory,
        })
        monitor.scope = () => {
          const scope = scene.getObjectsByProperty('type', 'Group').find(object => object.userData.scope)
          if (!scope) return null
          const { x, y } = scope.getWorldPosition(scope.position.clone()).project(camera)
          return { x, y }
        }
        monitor.camera = () => {
          const { x, y, z } = camera.getWorldDirection(camera.position.clone()).negate()
          return { yaw: Math.atan2(x, z) * 180 / Math.PI, polar: Math.acos(y) * 180 / Math.PI }
        }
        monitor.wires = () => {
          const mesh = scene.getObjectByName('jumper-tips') as InstancedMesh | undefined
          if (!mesh) return []
          const socketsByPoint = new Map<string, string>()
          const matrix = mesh.matrix.clone()
          const key = (m: InstancedMesh, i: number) => {
            m.getMatrixAt(i, matrix)
            return m.position.clone().setFromMatrixPosition(matrix).applyMatrix4(m.matrixWorld)
              .toArray().map(value => value.toFixed(3)).join(',')
          }
          for (let i = 0; i < sockets.count; i++) socketsByPoint.set(key(sockets, i), sockets.userData.holeIds[i])
          return Array.from({ length: mesh.count }, (_, i) => socketsByPoint.get(key(mesh, i)) ?? 'unattached')
        }
        monitor.sockets = () => {
          const matrix = sockets.matrix.clone()
          const position = sockets.position.clone()
          return Array.from({ length: sockets.count }, (_, i) => {
            sockets.getMatrixAt(i, matrix)
            const { x, y, z } = position.setFromMatrixPosition(matrix)
              .applyMatrix4(sockets.matrixWorld).project(camera)
            return { id: sockets.userData.holeIds[i] as string, x, y, z }
          })
        }
      }
    })
  })
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => window.labMonitor.frames.length),
    { timeout: 30_000, message: 'The 3D breadboard must reach the WebGL color pass' },
  ).toBeGreaterThan(0)
}

export async function settled(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const latest = window.labMonitor.frames.at(-1)
    return latest ? performance.now() - latest.time : 0
  }), { timeout: 15_000 }).toBeGreaterThan(500)
}
