import { buffer } from 'node:stream/consumers'
import { expect, test, type Page } from '@playwright/test'
import { buildDivider, button, insertMeter, newCircuit, probes, reading } from './lab'

async function library(page: Page) {
  await button(page, 'Projects').click()
  await button(page, 'Open project').click()
  return page.getByRole('dialog', { name: 'Projects' })
}

test('a named divider reopens across reloads and survives a portable backup', async ({ page }) => {
  await page.goto('/')
  await newCircuit(page)
  await buildDivider(page)
  await insertMeter(page, 'A10')
  await expect(reading(page)).toHaveText('+2.500 mA')
  await button(page, 'Projects').click()
  await button(page, 'Save as').click()
  await page.getByRole('textbox', { name: 'Project name' }).fill('Reference')
  await button(page, 'Save project').click()
  await expect(button(page, 'Projects')).toContainText('Reference')
  await expect(button(page, 'Projects')).toContainText('Saved')
  await page.reload()

  const projects = await library(page)
  await button(projects, 'Open Reference').click()
  await probes(page, 'DC voltage', 'E14', 'E22')
  await expect(reading(page)).toHaveText('+2.500 V')
  await library(page)
  await button(projects, 'Rename Reference').click()
  await projects.getByRole('textbox', { name: 'Project name' }).fill('Divider')
  await button(projects, 'Rename').click()
  const pending = page.waitForEvent('download')
  await button(projects, 'Export Divider').click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('Divider.json')
  const backup = await buffer(await download.createReadStream())
  const file = JSON.parse(backup.toString())
  expect(file.document.components).toHaveLength(3)
  expect(file.document.wires).toMatchObject([{ start: 'D18', end: 'D22' }])
  expect(file).not.toHaveProperty('meter')
  await button(projects, 'Delete Divider').click()
  await button(projects, 'Delete').click()
  await expect(projects).toContainText('No saved projects')
  await button(projects, 'Close projects').click()
  await newCircuit(page)
  await expect(button(page, 'Projects')).toContainText('Untitled circuit')
  await library(page)
  await projects.getByLabel('Import JSON').setInputFiles({
    name: 'Divider.json', mimeType: 'application/json', buffer: backup,
  })
  await expect(projects).toBeHidden()
  await expect(button(page, 'Projects')).toContainText('Divider')
  await insertMeter(page, 'A10')
  await expect(reading(page)).toHaveText('+2.500 mA')
})

test('unsupported imports leave unsaved changes and undo history intact', async ({ page }) => {
  await page.goto('/')
  await newCircuit(page)
  await buildDivider(page)
  await probes(page, 'DC voltage', 'E14', 'E22')
  await expect(reading(page)).toHaveText('+2.500 V')
  const projects = await library(page)
  await projects.getByLabel('Import JSON').setInputFiles({
    name: 'future.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":99}'),
  })
  await expect(projects.getByRole('alert')).toContainText('Unsupported project version')
  await button(projects, 'Close projects').click()
  await expect(reading(page)).toHaveText('+2.500 V')
  await button(page, 'Undo').click()
  await expect(reading(page)).toHaveText('+5.000 V')
})

test('draft recovery resumes the lesson but requires a fresh reading', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Experiments').click()
  await button(page, 'Voltage divider').click()
  await probes(page, 'DC voltage', 'E28', 'E36')
  await button(page, 'Next step').click()
  await expect(button(page, 'Projects')).toContainText('Draft saved')
  await page.reload()
  await button(page, 'Resume draft').click()
  const lesson = page.getByRole('region', { name: 'Guided experiment' })
  await expect(lesson).toContainText('Step 2 of 2')
  await expect(button(lesson, 'Finish experiment')).toBeDisabled()
  await probes(page, 'DC voltage', 'E32', 'E36')
  await expect(reading(page)).toHaveText('+2.500 V')
  await expect(button(lesson, 'Finish experiment')).toBeEnabled()
})
