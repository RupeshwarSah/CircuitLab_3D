import { expect, test } from '@playwright/test'
import { button } from '../e2e/lab'
import { observeWorkbench, settled } from '../performance/observe'

for (const [width, height] of [[1024, 768], [1280, 720], [1920, 1080]] as const) {
  test(`board, instruments and controls fit at ${width}×${height}`, async ({ page }, info) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    await observeWorkbench(page)
    await settled(page)
    const canvas = page.locator('canvas')
    await expect(canvas).toBeInViewport({ ratio: 0.99 })
    for (const name of ['Projects', 'Save', 'Undo', 'Redo', 'Experiments', 'Help']) {
      await expect(button(page, name)).toBeInViewport({ ratio: 0.99 })
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const sockets = await page.evaluate(() => window.labMonitor.sockets())
    expect(new Set(sockets.map(hole => hole.id)).size).toBe(830)
    expect(sockets.every(({ x, y, z }) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1)).toBe(true)

    // Inspect the composited canvas, including the light board and dark mat.
    // A successfully constructed but blank WebGL context must not pass.
    const png = await canvas.screenshot()
    const contrast = await page.evaluate(async data => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const sample = new OffscreenCanvas(192, 128).getContext('2d')!
      sample.drawImage(image, 0, 0, 192, 128)
      const rgba = sample.getImageData(0, 0, 192, 128).data
      const lightness: number[] = []
      for (let i = 0; i < rgba.length; i += 4) {
        lightness.push((rgba[i]! + 2 * rgba[i + 1]! + rgba[i + 2]!) / 4)
      }
      lightness.sort((a, b) => a - b)
      return lightness[Math.floor(lightness.length * 0.97)]! - lightness[Math.floor(lightness.length * 0.03)]!
    }, png.toString('base64'))
    expect(contrast).toBeGreaterThan(75)
    await info.attach('Workbench', { body: await page.screenshot(), contentType: 'image/png' })

    if (width === 1024) {
      await button(page, 'Parts').click()
      await expect(button(page, 'Resistor')).toBeInViewport()
      await button(page, 'Instruments and inspector').click()
    }
    await expect(page.getByRole('complementary', { name: 'Instruments and inspector' })).toBeInViewport()
  })
}
