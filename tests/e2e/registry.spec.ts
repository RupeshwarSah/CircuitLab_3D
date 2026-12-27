import { test, expect, type Page } from '@playwright/test'
import { models, registry, type Model } from '../../src/registry'
import { button, chooseSocket, inspector, newCircuit, place, probes, reading, selectPart } from './lab'

async function add(page: Page, model: Model, anchor: string, query: string) {
  const name = model === 'battery' ? 'Battery' : registry[model].name
  await button(page, 'Add Component').click()
  const dialog = page.getByRole('dialog', { name: 'Add Component' })
  await dialog.getByRole('searchbox').fill(query)
  await button(dialog, name).click()
  await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible()
  for (const pin of registry[model].pins)
    await expect(dialog.getByRole('cell', { name: pin.label, exact: true })).toBeVisible()
  await button(dialog, 'Add to board').click()
  await chooseSocket(page, anchor)
  if (model === 'battery') await chooseSocket(page, 'J61')
  await expect(inspector(page).getByText(name, { exact: true })).toBeVisible()
  await expect(inspector(page)).toContainText(anchor)
}

// Software WebGL can take several seconds per placement on the full board.
test.describe.configure({ timeout: 180_000 })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await newCircuit(page)
})

test('search, place and inspect every catalogue footprint', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const loaded = new Set<string>()
  page.on('response', (response) => {
    if (response.ok()) loaded.add(new URL(response.url()).pathname)
  })
  const parts: Model[] = [...models, 'resistor', 'led', 'switch', 'battery']
  const searches: Partial<Record<Model, string>> = {
    diode: '1N4007',
    zener: 'BZX55C5V1',
    npn: '2N3904',
    pnp: '2N3906',
    nmos: '2N7000',
    potentiometer: '3296W',
    opamp: 'LM358',
    comparator: 'LM393',
    xor: '74HC86',
    timer: 'NE555',
    dflip: '74HC74',
    counter: 'frequency divider',
    battery: 'battery',
  }
  for (const [i, model] of parts.entries()) {
    const { name, pins, parameters } = registry[model]
    const column = 3 + 5 * (i % 12)
    const row = i < 12 ? 'C' : 'H'
    await test.step(name, async () => {
      await add(page, model, row + column, searches[model] ?? name)
      if (i >= models.length) return
      for (const { label, x } of pins)
        await expect(inspector(page)).toContainText(label + ' ' + row + (column + x))
      for (const [key, field] of Object.entries(parameters)) {
        await expect(inspector(page).locator('[name="' + key + '"]')).toHaveValue(String(field.default))
      }
    })
  }
  if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    await expect.poll(() => models.filter((model) => !loaded.has(registry[model].asset))).toEqual([])
  }
  expect(errors).toEqual([])
  await page.screenshot({ path: info.outputPath('all-models.png') })
})

test('multiple capacitors retain independent edits after socket reselection', async ({ page }) => {
  await add(page, 'capacitor', 'A25', 'capacitor')
  const field = inspector(page).getByRole('spinbutton', { name: /Capacitance/ })
  await field.fill('0.0001')
  await button(inspector(page), 'Apply parameters').click()
  await add(page, 'capacitor', 'A30', 'capacitor')
  await expect(field).toHaveValue('0.000001')
  await selectPart(page, 'A26')
  await expect(field).toHaveValue('0.0001')
  await add(page, 'inductor', 'A35', 'inductor')
  const inductance = inspector(page).getByRole('spinbutton', { name: /Inductance/ })
  await inductance.fill('0.025')
  await button(inspector(page), 'Apply parameters').click()
  await selectPart(page, 'A30')
  await selectPart(page, 'A37')
  await expect(inductance).toHaveValue('0.025')
})

test('active outputs respond to the same 5 V and 0 V inputs on the board', async ({ page }) => {
  await place(page, ['Battery', 'B20', 'B21'])
  await probes(page, 'DC voltage', 'E22', 'E21')
  for (const [model, expected] of [
    ['and', '0.000 V'],
    ['or', '+5.000 V'],
    ['xor', '+5.000 V'],
    ['not', '+5.000 V'],
    ['opamp', '+12.00 V'],
    ['comparator', '+12.00 V'],
  ] as const) {
    await add(page, model, model === 'not' ? 'D21' : 'D20', registry[model].name)
    await expect(reading(page)).toHaveText(expected)
    await button(inspector(page), 'Delete').click()
    await expect(reading(page)).toHaveText('—')
  }
})
