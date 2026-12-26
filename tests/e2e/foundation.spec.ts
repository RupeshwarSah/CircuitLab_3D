import { expect, test } from '@playwright/test'
import { newCircuit, probes, reading } from './lab'

test('the CircuitLab 3D shell loads without uncaught errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))

  const response = await page.goto('/')
  expect(response?.ok()).toBe(true)
  await expect(page).toHaveTitle('CircuitLab 3D')
  await expect(page.getByRole('heading', { name: 'CircuitLab 3D', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('an unavailable WebGL context leaves socket and meter controls usable', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    // A browser can expose the API but deny creation of the actual GPU context.
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, receiver, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, receiver, args)
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('application', { name: '3D workbench' })).toContainText('WebGL 2')
  await newCircuit(page)
  await probes(page, 'Resistance', 'A1', 'E1')
  await expect(reading(page)).toHaveText('0.000 Ω')
  expect(errors).toEqual([])
})
