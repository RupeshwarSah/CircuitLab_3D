import { expect, test, type Page } from '@playwright/test'
import { observeWorkbench, settled } from '../performance/observe'
import { button, meter, newCircuit, reading } from './lab'

test.use({ hasTouch: true, deviceScaleFactor: 2 })

async function screenPoint(page: Page, id: string) {
  return page.locator('canvas').evaluate((canvas, id) => {
    const point = window.labMonitor.sockets().find((socket) => socket.id === id)
    if (!point) throw new Error(`No rendered socket ${id}`)
    const rect = canvas.getBoundingClientRect()
    return {
      x: rect.left + ((1 + point.x) * rect.width) / 2,
      y: rect.top + ((1 - point.y) * rect.height) / 2,
    }
  }, id)
}

async function tapSocket(page: Page, id: string) {
  const { x, y } = await screenPoint(page, id)
  await page.touchscreen.tap(x, y)
}

test('a physical switch click toggles the demo, while cancelling a press leaves it powered', async ({
  page,
}) => {
  const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
  test.skip(!webgl, 'Canvas picking requires WebGL 2')
  await observeWorkbench(page)
  await button(page, 'Top view').click()
  await settled(page)
  await expect(reading(page)).toHaveText('+2.130 V')
  // C13 sits under the center of the switch body between its two contacts.
  const { x, y } = await screenPoint(page, 'C13')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(button(page, 'Undo')).toBeDisabled()
  await page.mouse.click(x, y)
  await expect(reading(page)).toHaveText('0.000 V')
  await button(page, 'Undo').click()
  await expect(reading(page)).toHaveText('+2.130 V')
})

test('high-DPI socket taps and a two-tap jumper survive camera and viewport changes', async ({ page }) => {
  test.setTimeout(60_000)
  const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
  test.skip(!webgl, 'Canvas picking requires WebGL 2')
  await observeWorkbench(page)
  await newCircuit(page)
  await button(meter(page), 'Resistance').click()
  await button(meter(page), 'Red probe').click()
  await tapSocket(page, 'A28')
  await tapSocket(page, 'J28')
  await expect(reading(page)).toHaveText('OL')

  await page.setViewportSize({ width: 1366, height: 768 })
  const center = await page.locator('canvas').evaluate((canvas) => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  })
  await page.mouse.move(center.x, center.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(center.x - 80, center.y - 20, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  await page.mouse.wheel(0, -80)
  await settled(page)
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(button(meter(page), 'Red probe')).toContainText('A28')
  await expect(button(meter(page), 'Black probe')).toContainText('J28')

  await button(page, 'Wire').click()
  await tapSocket(page, 'E28')
  await expect(button(page, 'Undo')).toBeDisabled()
  const e = await screenPoint(page, 'E28')
  const f = await screenPoint(page, 'F28')
  await page.mouse.move((e.x + f.x) / 2, (e.y + f.y) / 2)
  await page.mouse.click((e.x + f.x) / 2, (e.y + f.y) / 2)
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(reading(page)).toHaveText('OL')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Wire').click()
  await tapSocket(page, 'E28')
  await tapSocket(page, 'F28')
  await expect(reading(page)).toHaveText('0.000 Ω')
  await button(page, 'Undo').click()
  await expect(reading(page)).toHaveText('OL')
})
