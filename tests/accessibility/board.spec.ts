import { expect, test, type Locator, type Page } from '@playwright/test'

const socketPicker = (page: Page) => page.getByRole('combobox', { name: 'Socket' })
const socketInfo = (page: Page) => page.getByRole('status', { name: 'Socket information' })

// Follow the real tab order to detect focus traps.
async function tabTo(page: Page, target: Locator, reverse = false) {
  await expect(target).toBeVisible()
  for (let i = 0; i < 70; i++) {
    if (await target.evaluate(element => element === document.activeElement)) return
    await page.keyboard.press(reverse ? 'Shift+Tab' : 'Tab')
  }
  await expect(target).toBeFocused()
}

for (const method of ['keyboard', 'pointer'] as const) {
  test(`assemble and measure a voltage divider with only the ${method}`, async ({ page }) => {
    await page.goto('/')
    async function activate(name: string, reverse = false) {
      const button = page.getByRole('button', { name, exact: true })
      if (method === 'pointer') return button.click()
      await tabTo(page, button, reverse)
      await page.keyboard.press('Enter')
    }
    async function choose(id: string, reverse = false) {
      const picker = socketPicker(page)
      if (method === 'pointer') {
        await picker.click()
        await page.getByRole('option', { name: new RegExp(`^${id},`) }).click()
      } else {
        await tabTo(page, picker, reverse)
        await page.keyboard.type(id.toLowerCase())
        await page.keyboard.press('Enter')
      }
      await expect(picker).toHaveAttribute('aria-expanded', 'false')
    }

    await activate('Projects')
    await activate('New circuit')
    await activate('Resistor')
    await choose('A1')
    // The parts tray precedes the picker. Stay in the page instead of
    // traversing past the final instrument control into browser chrome.
    await activate('Resistor', true)
    await choose('B5')
    await activate('Battery', true)
    await choose('C1')
    await choose('C9')
    await activate('Red probe')
    await choose('D5', true)
    await choose('D9')
    await expect(page.getByRole('status', { name: 'Meter reading' })).toHaveText('+2.500 V')
  })
}

test('screen reader guidance and arrow navigation reach the split supply rails', async ({ page }) => {
  await page.goto('/')
  const workbench = page.getByRole('application', { name: '3D workbench' })
  await expect(workbench).toHaveAccessibleDescription(/arrow keys/i)
  const picker = socketPicker(page)
  await picker.fill('top + 25')
  await picker.press('Enter')
  await expect(socketInfo(page)).toContainText('top plus left rail segment')
  await workbench.press('ArrowRight')
  await expect(socketInfo(page)).toContainText('top.plus.26, top plus right rail segment')
  await workbench.press('ArrowDown')
  await workbench.press('ArrowDown')
  await expect(socketInfo(page)).toContainText('A34, strip A34 through E34')
})

test('invalid socket search and Escape cannot add a component', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Resistor', exact: true }).click()
  const picker = socketPicker(page)
  await picker.fill('A64')
  await picker.press('Enter')
  await expect(picker).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('alert').filter({ hasText: 'Unknown socket' })).toBeVisible()
  await picker.press('Escape')
  await expect(picker).toHaveAttribute('aria-invalid', 'false')
  await picker.press('Escape')
  await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Wire tool' }).click()
  await picker.fill('A20')
  await picker.press('Enter')
  await expect(page.getByRole('button', { name: 'Wire tool' })).toHaveAttribute('aria-pressed', 'true')
  await picker.press('Escape')
  await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})
