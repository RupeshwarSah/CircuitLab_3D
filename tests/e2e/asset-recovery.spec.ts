import { expect, test } from '@playwright/test'
import { buildDivider, insertMeter, newCircuit, probes, reading } from './lab'

for (const state of ['missing', 'malformed']) {
  test(`divider measurements survive a ${state} resistor model`, async ({ page }) => {
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
    test.skip(!webgl, 'Model loading requires WebGL 2')
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    let intercepted = false
    await page.route('**/models/resistor.*.glb', async route => {
      if (state === 'missing') await route.fulfill({ status: 404 })
      else await route.fulfill({ contentType: 'model/gltf-binary', body: 'corrupt model' })
      intercepted = true
    })

    await page.goto('/')
    await newCircuit(page)
    await buildDivider(page)
    await expect.poll(() => intercepted).toBe(true)
    await probes(page, 'DC voltage', 'E14', 'E22')
    await expect(reading(page)).toHaveText('+2.500 V')
    await insertMeter(page, 'A10')
    await expect(reading(page)).toHaveText('+2.500 mA')
    await expect(page.getByText('DC simulation', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  })
}
