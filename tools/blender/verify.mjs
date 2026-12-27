/* global window, EventTarget */
import { Buffer } from 'node:buffer'
// Use the Vite development URL to import the live registry in Chromium.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { argv } from 'node:process'
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
const target = 'docs/evidence/assets'
try {
  const page = await browser.newPage({ viewport: { width: 1720, height: 1050 } })
  page.setDefaultTimeout(14000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', (event) => {
      const renderer = event.detail
      if (!renderer.isWebGLRenderer) return
      const draw = renderer.render.bind(renderer)
      renderer.render = (scene, camera) => {
        draw(scene, camera)
        if (scene.getObjectByName('sockets')) window.assetScene = { scene, camera }
      }
    })
  })
  await page.goto(argv[2] ?? 'http://127.0.0.1:5173/')
  await page.waitForFunction(() => !!window.assetScene)
  const fixture = await page.evaluate(async () => {
    const { registry, models, defaults } = await import('/src/registry/index.ts')
    const components = models.map((model, i) => {
      const { pins } = registry[model]
      const start = 4 + (i % 10) * 6
      const y = i < 10 ? 'C' : 'H'
      return {
        id: 'sample-' + model,
        model,
        params: defaults(model),
        kind: 'device',
        rotationDeg: 0,
        pins: Object.fromEntries(pins.map((pin) => [pin.key, y + (start + pin.x)])),
      }
    })
    return {
      schemaVersion: 1,
      id: 'asset-test',
      name: 'Package inspection',
      experiment: null,
      updatedAtIso: new Date().toISOString(),
      document: { schemaVersion: 1, boardLayoutId: 'bb830', components, wires: [] },
    }
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('canvas').first()
  await page.waitForFunction(() => {
    const { scene } = window.assetScene
    return !!(scene.getObjectByName('jack_0') && scene.getObjectByName('pin_positive'))
  })
  const scopePoint = await page.evaluate(() => {
    const { scene, camera } = window.assetScene
    const scope = scene.getObjectByName('jack_0')
    const p = scope.getWorldPosition(scope.position.clone())
    p.x += 12
    p.z -= 14
    return p.project(camera).toArray()
  })
  const box = await canvas.boundingBox()
  const openInstrument = async () => {
    await page.mouse.click(
      box.x + ((1 + scopePoint[0]) * box.width) / 2,
      box.y + ((1 - scopePoint[1]) * box.height) / 2,
    )
    await page.getByRole('dialog', { name: 'Signal instruments' }).waitFor()
  }
  await openInstrument()
  await page.getByLabel('A +', { exact: true }).selectOption('A31')
  await page.getByLabel('A −', { exact: true }).selectOption('A32')
  await button('Close instruments').click()
  await canvas.screenshot({ path: target + '/instruments.png' })
  await openInstrument()
  await button('Disconnect A').click()
  await button('Close instruments').click()
  await button('Projects').click()
  await button('Open project').click()
  await page.getByLabel('Import JSON').setInputFiles({
    name: 'inspection.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  })
  await page.waitForFunction((count) => {
    let n = 0
    window.assetScene.scene.traverse((node) => {
      if (node.userData.part && node.getObjectByName('pin_0')) n++
    })
    return n === count
  }, fixture.document.components.length)
  const report = await page.evaluate(async (components) => {
    const { board } = await import('/src/board/index.ts')
    const { scene } = window.assetScene
    const sockets = scene.getObjectByName('sockets')
    const devices = {}
    scene.traverse((node) => {
      if (node.userData.part) devices[node.userData.part] = node
    })
    return components.map((part) => ({
      model: part.model,
      errorsMm: Object.values(part.pins).map((hole, i) => {
        const matrix = sockets.matrix.clone()
        sockets.getMatrixAt(
          board.holes.findIndex((h) => h.id === hole),
          matrix,
        )
        const pin = devices[part.id].getObjectByName('pin_' + i)
        const anchor = pin.getWorldPosition(pin.position.clone())
        return anchor.distanceTo(
          sockets.position.clone().setFromMatrixPosition(matrix).applyMatrix4(sockets.matrixWorld),
        )
      }),
    }))
  }, fixture.document.components)
  await canvas.screenshot({ path: target + '/packages.png' })
  assert.deepEqual(errors, [])
  for (const r of report)
    assert(
      r.errorsMm.every((d) => d < 0.01),
      JSON.stringify(r),
    )
  await writeFile(target + '/alignment.json', JSON.stringify(report, null, 2) + '\n')
  await button('Select').click()
  const socket = page.getByRole('combobox', { name: 'Socket', exact: true })
  await socket.fill(fixture.document.components.find((c) => c.model === 'potentiometer').pins.a)
  await socket.press('Enter')
  await button('Focus selection').click()
  await page.waitForTimeout(500)
  await canvas.screenshot({ path: target + '/detail.png' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
