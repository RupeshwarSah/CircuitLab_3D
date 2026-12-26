// Compare the raw Blender export and delivery in a single Chromium WebGL context.
// No dev server or network is needed. Review images stay in the local cache.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { argv, stdout } from 'node:process'
import { URL } from 'node:url'
import { chromium } from '@playwright/test'
import { models } from './contract.mjs'

const { assets } = JSON.parse(await readFile('public/models/manifest.json', 'utf8'))
const selected = argv.slice(2)
const keys = selected.length ? selected : Object.keys(models)
const directory = '.cache/assets/review'
await mkdir(directory, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } })
  await page.route('**/*', async route => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/') {
      return route.fulfill({
        contentType: 'text/html',
        body: `<style>body{margin:0}</style>
          <script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>`,
      })
    }
    if (pathname.startsWith('/build/') || pathname.startsWith('/examples/jsm/')) {
      return route.fulfill({ path: 'node_modules/three' + pathname, contentType: 'text/javascript' })
    }
    return route.abort()
  })
  await page.goto('http://model-review.local/')
  for (const key of keys) {
    assert(Object.hasOwn(models, key) && assets[key], `Unavailable model: ${key}`)
    const files = [`.cache/assets/raw/${key}.glb`, 'public' + assets[key].url]
    const buffers = await Promise.all(files.map(file => readFile(file, 'base64')))
    const result = await page.evaluate(async ({ buffers, bounds }) => {
      const three = await import('three')
      const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js')
      const loader = new GLTFLoader()
      const size = 512
      const renderer = new three.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(size, size)
      renderer.setClearColor(0x253039)
      globalThis.document.body.replaceChildren(renderer.domElement)
      const scene = new three.Scene()
      const keyLight = new three.DirectionalLight(0xfff0da, 3)
      keyLight.position.set(-2, 4, 2)
      scene.add(keyLight, new three.HemisphereLight(0xe7f2ff, 0x8796a6, 2))
      const box = new three.Box3(new three.Vector3(...bounds.min), new three.Vector3(...bounds.max))
      const center = box.getCenter(new three.Vector3())
      const radius = box.getSize(new three.Vector3()).length() * 0.55
      const camera = new three.OrthographicCamera(-radius, radius, radius, -radius, 0.01, 10 * radius)
      camera.position.set(0.5, 1, 1).multiplyScalar(radius * 2).add(center)
      camera.lookAt(center)
      const gl = renderer.getContext()
      let reference
      let changed = 0
      let visible = 0
      for (const encoded of buffers) {
        const bytes = Uint8Array.from(globalThis.atob(encoded), c => c.charCodeAt(0))
        const { scene: model } = await loader.parseAsync(bytes.buffer, '')
        model.scale.setScalar(1000)
        scene.add(model)
        renderer.render(scene, camera)
        const pixels = new Uint8Array(size * size * 4)
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (reference) {
          for (let i = 0; i < pixels.length; i++) {
            if (Math.abs(pixels[i] - reference[i]) > 1) changed++
            if (i % 4 === 0 && pixels[i] !== pixels[0]) visible++
          }
        } else reference = pixels
        scene.remove(model)
      }
      renderer.dispose()
      return { changed, visible }
    }, { buffers, bounds: assets[key].boundsMm })
    await page.screenshot({ path: `${directory}/${key}.png` })
    assert(result.visible > 100, `${key}: blank render`)
    assert.equal(result.changed, 0, `${key}: pixel values changed after optimization`)
    stdout.write(`${key}: matching raw and optimized renders\n`)
  }
} finally {
  await browser.close()
}
