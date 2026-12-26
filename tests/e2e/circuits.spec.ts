import { expect, test } from '@playwright/test'
import {
  buildDivider, button, insertMeter, inspector, meter, newCircuit, place, probes, reading, selectPart,
} from './lab'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await newCircuit(page)
})

test('opening the divider return, measuring the gap and restoring it', async ({ page }) => {
  await buildDivider(page)
  await probes(page, 'DC voltage', 'E14', 'E22')
  await expect(reading(page)).toHaveText('+2.500 V')
  await insertMeter(page, 'A10')
  await expect(reading(page)).toHaveText('+2.500 mA')
  await button(meter(page), 'Remove meter').click()

  // Meter actions must leave the return jumper as the latest undoable edit.
  await button(page, 'Undo').click()
  await probes(page, 'DC voltage', 'E14', 'E22')
  await expect(reading(page)).toHaveText('+5.000 V')
  await selectPart(page, 'B14')
  await expect(inspector(page).getByText('0 A', { exact: true })).toBeVisible()
  await probes(page, 'DC current', 'D18', 'D22')
  await expect(reading(page)).toHaveText('+2.500 mA')
  await button(meter(page), 'Swap probes').click()
  await expect(reading(page)).toHaveText('-2.500 mA')
  await button(meter(page), 'Clear probes').click()
  await button(page, 'Redo').click()
  await probes(page, 'DC voltage', 'E14', 'E22')
  await expect(reading(page)).toHaveText('+2.500 V')

  await probes(page, 'Resistance', 'E10', 'E22')
  await expect(reading(page)).toHaveText('—')
  await expect(meter(page).getByRole('alert')).toContainText('Disconnect the battery')
})

test('a short clears affected readings but leaves the other circuit usable', async ({ page }) => {
  await place(page, ['Battery', 'A10', 'A14'])
  await place(page, ['Resistor', 'B10'])
  await place(page, ['Battery', 'F10', 'F14'])
  await place(page, ['Resistor', 'G10'])
  await probes(page, 'DC voltage', 'D10', 'D14')
  await expect(reading(page)).toHaveText('+5.000 V')
  await place(page, ['Wire', 'E10', 'E14'])
  await expect(page.getByText('DC fault', { exact: true })).toBeVisible()
  await expect(reading(page)).toHaveText('—')
  await expect(meter(page).getByRole('alert')).toContainText('circuit fault')
  await probes(page, 'DC voltage', 'J10', 'J14')
  await expect(reading(page)).toHaveText('+5.000 V')
  await button(page, 'Undo').click()
  await probes(page, 'DC voltage', 'D10', 'J14')
  await expect(reading(page)).toHaveText('—')
  await expect(meter(page).getByRole('alert')).toContainText('No shared voltage reference')
  await probes(page, 'DC voltage', 'D10', 'D14')
  await expect(reading(page)).toHaveText('+5.000 V')
})

test('LED overload reports the actual current and clears on undo', async ({ page }) => {
  await place(page, ['LED', 'B14'])
  await place(page, ['Battery', 'C10', 'C15'])
  await place(page, ['Resistor', 'A10'])
  await button(inspector(page), '290 Ω').click()
  await insertMeter(page, 'A10')
  await expect(reading(page)).toHaveText('+10.00 mA')
  const resistance = inspector(page).getByRole('spinbutton', { name: 'Resistance' })
  await resistance.fill('0')
  await expect(button(inspector(page), 'Apply value')).toBeDisabled()
  await expect(reading(page)).toHaveText('+10.00 mA')
  await resistance.fill('90')
  await button(inspector(page), 'Apply value').click()
  await expect(page.getByText('DC warning', { exact: true })).toBeVisible()
  await expect(reading(page)).toHaveText('+30.00 mA')
  await button(page, 'Undo').click()
  await expect(page.getByText('DC simulation', { exact: true })).toBeVisible()
  await expect(reading(page)).toHaveText('+10.00 mA')
})
