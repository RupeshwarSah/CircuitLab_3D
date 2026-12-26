import { cpus } from 'node:os'
import { expect, test, type Page } from '@playwright/test'
import { button, chooseSocket, newCircuit, probes, reading } from '../e2e/lab'
import { observeWorkbench, settled } from './observe'
import { referenceProject } from './fixture'

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })

async function importFixture(page: Page) {
  const project = referenceProject()
  expect(project.document.components).toHaveLength(30)
  expect(project.document.wires).toHaveLength(20)
  const projects = button(page, 'Projects')
  await projects.click()
  await page.getByLabel('Import JSON', { exact: true }).setInputFiles({
    name: 'reference.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  })
  await expect(projects).toContainText(project.name)
}

async function measuredCircuit(page: Page) {
  await observeWorkbench(page)
  await importFixture(page)
  await probes(page, 'DC voltage', 'D2', 'D7')
  await expect(reading(page)).toHaveText('+5.000 V')
  await settled(page)
}

test('populated board stays inside the color-pass budget and sleeps when idle', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60_000)
  await measuredCircuit(page)
  const { gpu, latest, frames } = await page.evaluate(() => {
    const { frames, gpu } = window.labMonitor
    return { gpu, latest: frames.at(-1)!, frames: frames.length }
  })
  const measurement = { cpu: cpus()[0]?.model, browser: browser.version(), gpu, ...latest }
  await info.attach('Renderer', {
    body: JSON.stringify(measurement, null, 2),
    contentType: 'application/json',
  })
  console.log(measurement)
  expect.soft(latest.calls).toBeLessThanOrEqual(150)
  expect.soft(latest.triangles).toBeLessThanOrEqual(250_000)
  await page.waitForTimeout(2_000)
  expect(await page.evaluate(() => window.labMonitor.frames.length)).toBe(frames)
})

// Run the long tests serially on the designated reference hardware. A software
// rasterizer can verify the scene budgets, but cannot stand in for a desktop GPU.
if (process.env.LAB_BENCHMARK === '1') {
  test('five ten-second orbit and wiring runs', async ({ page, browser }, info) => {
    test.setTimeout(180_000)
    await measuredCircuit(page)
    const canvas = await page.locator('canvas').boundingBox()
    if (!canvas) throw new Error('No workbench canvas')
    const center = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 }
    const runs: number[][] = []
    for (let run = 0; run < 5; run++) {
      const deltas: number[] = []
      for (const mode of ['orbit', 'wire']) {
        if (mode === 'orbit') {
          await page.mouse.move(center.x, center.y)
          await page.mouse.down({ button: 'right' })
        } else {
          await button(page.getByRole('region', { name: 'Components' }), 'Wire').click()
          await chooseSocket(page, 'G8')
        }
        const start = await page.evaluate(() => window.labMonitor.frames.length)
        const begin = performance.now()
        while (performance.now() - begin < 5000) {
          const angle = ((performance.now() - begin) * Math.PI) / 500
          await page.mouse.move(center.x + 96 * Math.sin(angle), center.y + 24 * Math.sin(angle * 2))
        }
        const times = await page.evaluate(
          (i) => window.labMonitor.frames.slice(i).map((f) => f.time),
          start,
        )
        expect(times.length, `No ${mode} movement`).toBeGreaterThan(1)
        const intervals = times.slice(1).map((time, i) => time - times[i]!)
        deltas.push(...intervals)
        intervals.sort((a, b) => a - b)
        console.log({
          run: run + 1,
          mode,
          frames: intervals.length,
          p95: intervals[Math.ceil(intervals.length * 0.95) - 1],
        })
        if (mode === 'orbit') await page.mouse.up({ button: 'right' })
        await page.keyboard.press('Escape')
        await button(page, 'Fit board').click()
        await settled(page)
      }
      runs.push(deltas)
    }
    const summary = runs.map((times) => {
      times.sort((a, b) => a - b)
      return {
        frames: times.length,
        median: times[Math.floor(times.length / 2)],
        p95: times[Math.ceil(times.length * 0.95) - 1]!,
      }
    })
    const report = {
      cpu: cpus()[0]?.model,
      browser: browser.version(),
      gpu: await page.evaluate(() => window.labMonitor.gpu),
      summary,
    }
    console.log(report)
    await info.attach('Frame times (ms)', {
      body: JSON.stringify(report, null, 2),
      contentType: 'application/json',
    })
    for (const { p95 } of summary) expect.soft(p95).toBeLessThanOrEqual(33.3)
  })

  test('20 load and clear cycles release geometries and textures', async ({ page }, info) => {
    test.setTimeout(240_000)
    await observeWorkbench(page)
    const samples = []
    for (let i = 0; i < 20; i++) {
      await importFixture(page)
      await settled(page)
      await newCircuit(page)
      await button(page, 'Discard changes').click()
      await expect(button(page, 'Projects')).toContainText('Untitled circuit')
      await settled(page)
      samples.push(await page.evaluate(() => window.labMonitor.memory()))
    }
    await info.attach('Resources after clear', {
      body: JSON.stringify(samples),
      contentType: 'application/json',
    })
    for (const key of ['geometries', 'textures'] as const) {
      const values = samples.map((sample) => sample[key])
      expect(Math.max(...values.slice(-3))).toBeLessThanOrEqual(Math.max(...values.slice(0, 3)))
    }
  })
}
