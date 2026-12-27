// Run against a local Vite server, using the same project-local Chromium as Playwright.
import { strict as assert } from 'node:assert'
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { env } from 'node:process'
import { log } from 'node:console'

const directory = 'projects/evidence'
mkdirSync(directory, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.setDefaultTimeout(10000)
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const screenshot = (name) => page.screenshot({ path: directory + '/' + name + '.jpg', quality: 88 })
const results = []
try {
  await page.goto(env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173')
  for (const path of globSync('projects/*/*/circuit.json').sort()) {
    const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
    const { name, id, document } = read(path)
    const { checks } = read(path.replace('circuit.json', 'guide.json'))
    await button('Project gallery').click()
    const gallery = page.getByRole('dialog', { name: 'Project gallery' })
    await button(name, gallery).click()
    if (id === 'rc-charge') await screenshot('gallery')
    await button('Open project', gallery).click()
    await button('Projects').filter({ hasText: name }).waitFor()
    assert.equal(
      await page.getByRole('region', { name: 'Live readings' }).getByRole('button').count(),
      document.components.length,
    )
    const meter = page.getByRole('status', { name: 'Meter reading' })
    const scope = page.getByRole('dialog', { name: 'Signal instruments' })
    for (const { red, black, mode, expected, seconds, hz, phase } of checks) {
      let display
      if (mode === 'dc') {
        const socket = page.getByRole('combobox', { name: 'Socket', exact: true })
        for (const [label, hole] of [
          ['Red probe', red],
          ['Black probe', black],
        ]) {
          await button(label).click()
          await socket.fill(hole)
          await socket.press('Enter')
        }
        display = await meter.innerText()
      } else {
        await button('Oscilloscope').click()
        await button(mode === 'ac' ? 'AC sweep' : 'Oscilloscope', scope).click()
        if (mode === 'ac') {
          await scope.getByLabel('Start Hz').fill(String(hz))
        } else {
          await scope.getByLabel('Time / div').selectOption(seconds > 0.01 ? '0.05' : '0.0005')
          await scope.getByLabel('A scale').selectOption(expected > 7 ? '5' : '2')
        }
        await scope.getByLabel('A +', { exact: true }).selectOption(red)
        await scope.getByLabel('A −', { exact: true }).selectOption(black)
        const cursor = scope.getByLabel('Measurement cursor')
        await cursor.press('Home')
        const fraction = mode === 'ac' ? 0 : seconds / (seconds > 0.01 ? 0.5 : 0.005)
        if (fraction > 0) await cursor.fill(String(Math.round(fraction * 1000)))
        display = (
          await scope
            .locator('strong')
            .filter({ hasText: /^\s*A / })
            .innerText()
        ).replace(/^\s*A /, '')
        if (mode === 'ac') {
          const angle = await scope
            .locator('strong')
            .filter({ hasText: /^\s*B / })
            .innerText()
          assert(Math.abs(parseFloat(angle.replace(/^\s*B /, '')) - phase) < 0.01, angle)
          display += ' / ' + angle
        }
        if (id === 'full-wave' && seconds === 0.00025) await screenshot('rectifier')
        await button('Close instruments', scope).click()
      }
      log(id, mode, red, black, expected, display)
      assert(Math.abs(parseFloat(display) - expected) < 0.005, id + ' ' + display)
      assert.match(display, mode === 'ac' ? /dB/ : / V/)
      results.push({ id, mode, red, black, seconds, hz, expected, display })
    }
    if (id === 'full-adder') await screenshot('adder')
  }
  assert.deepEqual(errors, [])
  writeFileSync(
    directory + '/readings.json',
    JSON.stringify({ chromium: browser.version(), results }, null, 2) + '\n',
  )
} finally {
  await browser.close()
}
