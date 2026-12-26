// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import type { CircuitDocument } from '../contracts'
import { HolePicker } from './index'

afterEach(cleanup)

const circuit: CircuitDocument = {
  schemaVersion: 1,
  boardLayoutId: 'bb830',
  components: [{
    kind: 'led', id: 'D1', pins: { anode: 'A1', cathode: 'A2' },
    rotationDeg: 0, forwardVoltageVolts: 2,
  }],
  wires: [{ id: 'W1', start: 'top.plus.1', end: 'B4', color: '#ff0000', bends: [] }],
}

function setup() {
  const choose = vi.fn()
  function Picker() {
    const [focused, focus] = useState<string | null>(null)
    return <HolePicker document={circuit} focused={focused} onFocusHole={focus}
      onChoose={choose} message="Select a socket." />
  }
  render(<Picker />)
  const input = screen.getByRole('combobox', { name: 'Socket' })
  const enter = (value: string) => fireEvent.change(input, { target: { value } })
  const press = (key: string) => fireEvent.keyDown(input, { key })
  const info = screen.getByRole('status', { name: 'Socket information' })
  return { input, enter, press, choose, info }
}

test('previewing a socket announces the strip and polarity before choosing', () => {
  const { enter, press, choose, info, input } = setup()
  expect(screen.getByRole('status', { name: 'Board feedback' })).toHaveTextContent('Select a socket.')
  enter('a1')
  expect(info).toHaveTextContent('A1, strip A1 through E1, led D1, pin anode')
  expect(choose).not.toHaveBeenCalled()
  press('Enter')
  expect(choose).toHaveBeenCalledExactlyOnceWith('A1')
  expect(input).toHaveAttribute('aria-expanded', 'false')
})

test('rail suggestions support arrows, symbol aliases, and pointer selection', () => {
  const { enter, press, choose, info, input } = setup()
  enter('Top + 1')
  expect(info).toHaveTextContent('top plus left rail segment, wire to B4')
  press('ArrowDown')
  const next = screen.getByRole('option', { selected: true })
  expect(next).toHaveTextContent('top.plus.10')
  expect(input).toHaveAttribute('aria-activedescendant', next.id)
  press('Enter')
  expect(choose).toHaveBeenCalledWith('top.plus.10')
  enter('bottom minus 4')
  fireEvent.click(screen.getByRole('option', { name: /bottom.minus.40,/ }))
  expect(info).toHaveTextContent('bottom minus right rail segment')
  expect(choose).toHaveBeenLastCalledWith('bottom.minus.40')
})

test('the choose button replaces a rail alias and selects it for the next entry', () => {
  const { enter, input, choose } = setup()
  enter('bottom - 29')
  fireEvent.click(screen.getByRole('button', { name: 'Choose socket' }))
  expect(input).toHaveFocus()
  expect(input).toHaveValue('bottom.minus.29')
  expect(input).toHaveAttribute('aria-expanded', 'false')
  expect(input).toHaveProperty('selectionStart', 0)
  expect(input).toHaveProperty('selectionEnd', 'bottom.minus.29'.length)
  expect(choose).toHaveBeenCalledExactlyOnceWith('bottom.minus.29')
})

test('incomplete, unknown and cancelled entries never commit a socket', () => {
  const { enter, press, choose, input } = setup()
  enter('J')
  press('Enter')
  enter('J64')
  expect(screen.getByRole('alert')).toHaveTextContent('Unknown socket')
  expect(input).toHaveAttribute('aria-invalid', 'true')
  press('Enter')
  enter('E2')
  press('Escape')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(choose).not.toHaveBeenCalled()
})
