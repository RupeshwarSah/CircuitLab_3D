import { expect, test, type Page } from '@playwright/test'
import { button, inspector, reading } from '../e2e/lab'
import { observeWorkbench, settled } from '../performance/observe'

async function clickSocket(page: Page, id: string) {
  const { x, y } = await page.locator('canvas').evaluate((canvas, id) => {
    const point = window.labMonitor.sockets().find((socket) => socket.id === id)!
    const box = canvas.getBoundingClientRect()
    return { x: box.left + ((point.x + 1) * box.width) / 2, y: box.top + ((1 - point.y) * box.height) / 2 }
  }, id)
  await page.mouse.click(x, y)
}

async function drag(page: Page, button: 'left' | 'middle' | 'right', dx: number, dy: number) {
  const box = (await page.locator('canvas').boundingBox())!
  const x = box.x + (box.width - dx * box.height) / 2
  const y = box.y + (box.height - dy * box.height) / 2
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  await page.mouse.move(x + dx * box.height, y + dy * box.height, { steps: 12 })
  await page.mouse.up({ button })
  await settled(page)
}

test('orbit, tilt, place, rotate and connect while preserving all existing wire contacts', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await observeWorkbench(page)
  await settled(page)
  const pose = () => page.evaluate(() => window.labMonitor.camera())
  const wires = () => page.evaluate(() => window.labMonitor.wires())
  const initialTips = await wires()
  expect(initialTips).toHaveLength(18)
  expect(initialTips).not.toContain('unattached')
  const initialPose = await pose()
  const capture = async (name: string) => {
    const { yaw, polar } = await pose()
    console.log(name, { yaw, polar })
    if (process.env.LAB_CAPTURE === '1')
      await page.screenshot({ path: 'docs/evidence/camera/' + name + '.png' })
  }
  await drag(page, 'right', -0.54, -0.1)
  const orbit = await pose()
  expect(orbit.yaw - initialPose.yaw).toBeGreaterThan(100)
  expect(orbit.polar - initialPose.polar).toBeGreaterThan(15)
  await capture('orbit')
  await drag(page, 'left', -0.18, 0.05)
  expect((await pose()).yaw - orbit.yaw).toBeGreaterThan(30)
  await expect(button(page, 'Undo')).toBeDisabled()

  await button(page, 'Resistor').click()
  await clickSocket(page, 'A36')
  await expect(inspector(page)).toContainText('A36 → A40')
  await button(page, 'Rotate selection').click()
  await expect(inspector(page)).toContainText('A36 → E36')
  await button(page, 'Move selection').click()
  await clickSocket(page, 'A39')
  await expect(inspector(page)).toContainText('A39 → E39')
  await button(page, 'Focus selection').click()
  await settled(page)
  const center = await page.evaluate(() => window.labMonitor.sockets().find((s) => s.id === 'C39')!)
  expect(Math.hypot(center.x, center.y)).toBeLessThan(0.2)
  await capture('focus')
  await drag(page, 'middle', 0.12, 0)
  const panned = await page.evaluate(() => window.labMonitor.sockets().find((s) => s.id === 'C39')!)
  expect(panned.x - center.x).toBeGreaterThan(0.1)
  const zoom = page.getByTitle('Reset camera')
  const beforeWheel = await zoom.textContent()
  await page.mouse.wheel(0, -80)
  await settled(page)
  expect(await zoom.textContent()).not.toBe(beforeWheel)
  await button(page, 'Fit board').click()
  await settled(page)
  expect((await pose()).yaw).toBeCloseTo(initialPose.yaw)
  expect((await pose()).polar).toBeCloseTo(initialPose.polar)
  await button(page, 'Wire tool').click()
  await clickSocket(page, 'E35')
  await drag(page, 'right', -0.48, -0.08)
  await clickSocket(page, 'F35')
  await button(page, 'Select').click()
  const finalTips = [...initialTips, 'E35', 'F35']
  for (const [preset, yaw, polar] of [
    ['front', 0, 68],
    ['side', 90, 68],
    ['rear', 180, 68],
    ['perspective', -38, 48],
    ['top', 0, 0],
  ] as const) {
    await page.getByRole('combobox', { name: 'Camera preset' }).selectOption(preset)
    await settled(page)
    expect(Math.abs((await pose()).yaw)).toBeCloseTo(Math.abs(yaw))
    expect((await pose()).polar).toBeCloseTo(polar)
    expect(await wires()).toEqual(finalTips)
    await expect(reading(page)).toHaveText('+2.130 V')
    await capture(preset)
  }
  const box = (await page.locator('canvas').boundingBox())!
  const scope = await page.evaluate(() => window.labMonitor.scope())
  expect(scope).not.toBeNull()
  await page.mouse.click(
    box.x + ((1 + scope!.x) * box.width) / 2,
    box.y + ((1 - scope!.y) * box.height) / 2,
  )
  await expect(page.getByRole('dialog', { name: 'Signal instruments' })).toBeVisible()
  await button(page, 'Close instruments').click()
})
