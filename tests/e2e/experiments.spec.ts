import { expect, test, type Page } from '@playwright/test'
import { button, chooseSocket, insertMeter, inspector, meter, place, probes, reading, selectPart } from './lab'

async function start(page: Page, title: string) {
  await page.goto('/')
  await button(page, 'Experiments').click()
  await button(page.getByRole('dialog', { name: 'Guided experiments' }), title).click()
  const lesson = page.getByRole('region', { name: 'Guided experiment' })
  await expect(lesson.getByRole('heading', { name: title })).toBeVisible()
  await expect(button(lesson, 'Next step')).toBeDisabled()
  return lesson
}

async function finish(page: Page) {
  await button(page, 'Finish experiment').click()
  await expect(page.getByText('Experiment complete', { exact: true })).toBeVisible()
}

test('continuity requires a real bridge and reacts to undo and redo', async ({ page }) => {
  const lesson = await start(page, 'Breadboard basics')
  await button(lesson, 'Show hint').click()
  await button(lesson, 'Next hint').click()
  await expect(lesson.getByRole('listitem')).toHaveCount(2)

  await probes(page, 'Resistance', 'A28', 'E28')
  await expect(reading(page)).toHaveText('0.000 Ω')
  await button(lesson, 'Next step').click()
  await button(meter(page), 'Black probe').click()
  await chooseSocket(page, 'J28')
  await expect(reading(page)).toHaveText('OL')
  await button(lesson, 'Next step').click()
  await place(page, ['Wire', 'E28', 'F28'])
  await expect(reading(page)).toHaveText('0.000 Ω')
  await button(page, 'Undo').click()
  await expect(reading(page)).toHaveText('OL')
  await expect(button(lesson, 'Finish experiment')).toBeDisabled()
  await button(page, 'Redo').click()
  await finish(page)
  await button(lesson, 'Reset experiment').click()
  await expect(lesson).toContainText('Step 1 of 3')
})

test('moving a resistor transforms a series network into a parallel one', async ({ page }) => {
  const lesson = await start(page, 'Resistor networks')
  await probes(page, 'Resistance', 'A28', 'A36')
  await expect(reading(page)).toHaveText('2.000 kΩ')
  await button(lesson, 'Next step').click()
  await selectPart(page, 'D32')
  await button(inspector(page), 'Move').click()
  await chooseSocket(page, 'D28')
  await probes(page, 'Resistance', 'A28', 'A32')
  await expect(reading(page)).toHaveText('500.0 Ω')
  await finish(page)
})

test('divider lesson rejects reversed leads and checks the midpoint', async ({ page }) => {
  const lesson = await start(page, 'Voltage divider')
  await probes(page, 'DC voltage', 'E36', 'E28')
  await expect(reading(page)).toHaveText('-5.000 V')
  await expect(button(lesson, 'Next step')).toBeDisabled()
  await button(meter(page), 'Swap probes').click()
  await button(lesson, 'Next step').click()
  await button(meter(page), 'Red probe').click()
  await chooseSocket(page, 'E32')
  await expect(reading(page)).toHaveText('+2.500 V')
  await finish(page)
})

test('series meter reads zero when the switch opens', async ({ page }) => {
  const lesson = await start(page, 'Switched current')
  await insertMeter(page, 'B28')
  await expect(reading(page)).toHaveText('+2.500 mA')
  await button(lesson, 'Next step').click()
  await selectPart(page, 'D32')
  await button(inspector(page), 'Toggle switch').click()
  await expect(reading(page)).toHaveText('0.000 A')
  await finish(page)
})

test('LED lesson requires correcting polarity before checking current', async ({ page }) => {
  const lesson = await start(page, 'LED troubleshooting')
  await selectPart(page, 'D33')
  await button(inspector(page), 'Delete').click()
  await expect(button(lesson, 'Next step')).toBeDisabled()
  await place(page, ['LED', 'D32'])
  await button(lesson, 'Next step').click()
  await insertMeter(page, 'B28')
  await expect(reading(page)).toHaveText('+10.00 mA')
  await finish(page)
})
