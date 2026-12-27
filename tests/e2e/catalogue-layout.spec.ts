import { expect, test } from '@playwright/test'
import { button, chooseSocket, newCircuit, inspector } from './lab'

test('catalogue actions stay visible with a long parameter table at laptop height', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await newCircuit(page)
  await button(page, 'Add Component').click()
  const dialog = page.getByRole('dialog', { name: 'Add Component' })
  await dialog.getByRole('searchbox').fill('generator')
  await expect(button(dialog, 'Add to board')).toBeInViewport({ ratio: 0.99 })
  await button(dialog, 'Create variant').click()
  await expect(button(dialog, 'Save variant')).toBeInViewport({ ratio: 0.99 })
  await button(dialog, 'Cancel').click()
  await button(dialog, 'Add to board').click()
  await chooseSocket(page, 'A40')
  await expect(inspector(page)).toContainText('Function generator')
  await button(page, 'Project gallery').click()
  const gallery = page.getByRole('dialog', { name: 'Project gallery' })
  await gallery.locator('summary').click()
  await expect(button(gallery, 'Open project')).toBeInViewport({ ratio: 0.99 })
})
