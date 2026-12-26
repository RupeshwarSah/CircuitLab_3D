import type { Locator, Page } from '@playwright/test'

export function button(scope: Page | Locator, name: string) {
  return scope.getByRole('button', { name, exact: true })
}

export async function newCircuit(page: Page) {
  await button(page, 'Projects').click()
  await button(page, 'New circuit').click()
}

export async function chooseSocket(page: Page, id: string) {
  const socket = page.getByRole('combobox', { name: 'Socket', exact: true })
  await socket.fill(id)
  await socket.press('Enter')
}

type Placement = [kind: 'Resistor' | 'LED' | 'Switch', anchor: string]
  | [kind: 'Wire' | 'Battery', start: string, end: string]

export async function place(page: Page, [kind, ...holes]: Placement) {
  await button(page.getByRole('region', { name: 'Components' }), kind).click()
  for (const hole of holes) await chooseSocket(page, hole)
}

export async function selectPart(page: Page, socket: string) {
  await button(page, 'Select').click()
  await chooseSocket(page, socket)
}

export function inspector(page: Page) {
  return page.getByRole('region', { name: 'Inspector' })
}

/** A removable return jumper permits open-circuit checks and manual series metering. */
export async function buildDivider(page: Page) {
  await place(page, ['Resistor', 'A10'])
  await place(page, ['Resistor', 'B14'])
  await place(page, ['Battery', 'C10', 'C22'])
  await place(page, ['Wire', 'D18', 'D22'])
}

export function meter(page: Page) {
  return page.getByRole('region', { name: 'Digital multimeter' })
}

export function reading(page: Page) {
  return meter(page).getByRole('status', { name: 'Meter reading' })
}

export async function probes(page: Page, mode: 'DC voltage' | 'DC current' | 'Resistance',
  red: string, black: string) {
  const instrument = meter(page)
  await button(instrument, mode).click()
  await button(instrument, 'Red probe').click()
  await chooseSocket(page, red)
  await button(instrument, 'Black probe').click()
  await chooseSocket(page, black)
}

export async function insertMeter(page: Page, socket: string) {
  await selectPart(page, socket)
  await button(meter(page), 'DC current').click()
  await button(meter(page), 'Insert in series').click()
}
