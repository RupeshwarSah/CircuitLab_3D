// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Inspector, Palette, WIRE_COLORS } from './index'

afterEach(cleanup)

function actions() {
  return {
    onWireColor: vi.fn(), onDelete: vi.fn(), onMove: vi.fn(),
    onRotate: vi.fn(), onToggle: vi.fn(), onValue: vi.fn(),
  }
}

const button = (name: string) => screen.getByRole('button', { name })

test('palette filters by part name and function, and reports part and color choices', () => {
  const onPick = vi.fn()
  const onWireColor = vi.fn()
  render(<Palette active="wire" wireColor={WIRE_COLORS.Red} onPick={onPick} onWireColor={onWireColor} />)
  expect(button('Wire')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Red')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(button('Blue'))
  expect(onWireColor).toHaveBeenCalledWith(WIRE_COLORS.Blue)
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'DIODE' } })
  expect(screen.queryByRole('button', { name: 'Wire' })).not.toBeInTheDocument()
  fireEvent.click(button('LED'))
  expect(onPick).toHaveBeenCalledWith('led')
  fireEvent.change(search, { target: { value: 'missing' } })
  expect(screen.getByText('No matching components.')).toBeVisible()
  fireEvent.click(button('Clear search'))
  for (const name of ['Resistor', 'Battery', 'LED', 'Switch', 'Wire']) expect(button(name)).toBeVisible()
})

test('resistance edits require a finite positive value, convert units and refresh on undo', () => {
  const handlers = actions()
  const part = { id: 'R1', kind: 'resistor', value: 1000, voltage: 2.5, current: 0.0025 } as const
  const { rerender } = render(<Inspector selection={part} {...handlers} />)
  const resistance = screen.getByRole('spinbutton', { name: 'Resistance' })
  expect(resistance).toHaveValue(1000)
  expect(screen.getByText('2.5 mA')).toBeVisible()
  for (const value of ['', '-2', '0']) {
    fireEvent.change(resistance, { target: { value } })
    expect(button('Apply value')).toBeDisabled()
    expect(screen.getByRole('alert')).toBeVisible()
  }
  expect(handlers.onValue).not.toHaveBeenCalled()
  fireEvent.change(resistance, { target: { value: '2.2' } })
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'kΩ' } })
  fireEvent.click(button('Apply value'))
  expect(handlers.onValue).toHaveBeenCalledWith(2200)
  rerender(<Inspector selection={{ ...part, value: 2200 }} {...handlers} />)
  expect(screen.getByRole('spinbutton')).toHaveValue(2200)
  expect(screen.getByRole('combobox')).toHaveValue('Ω')
  rerender(<Inspector selection={part} {...handlers} />)
  expect(screen.getByRole('spinbutton')).toHaveValue(1000)
  fireEvent.click(button('290 Ω'))
  expect(handlers.onValue).toHaveBeenLastCalledWith(290)
})

test('inspector follows selection, exposes applicable actions and clears stale readings', () => {
  const handlers = actions()
  const { rerender } = render(<Inspector {...handlers} selection={null} counts={{ wire: 2, resistor: 3, battery: 1 }} />)
  expect(screen.getByText('4')).toBeVisible()
  expect(screen.getByText('2')).toBeVisible()
  rerender(<Inspector {...handlers} selection={{ kind: 'battery', id: 'B1', value: 5, current: -0.005 }} />)
  expect(screen.getByText('-5 mA')).toBeVisible()
  fireEvent.click(button('9 V'))
  expect(handlers.onValue).toHaveBeenCalledWith(9)
  rerender(<Inspector {...handlers} selection={{ kind: 'switch', id: 'S1', closed: true }} />)
  expect(screen.queryByText('-5 mA')).not.toBeInTheDocument()
  fireEvent.click(button('Toggle switch'))
  expect(handlers.onToggle).toHaveBeenCalledOnce()
  fireEvent.click(button('Rotate'))
  expect(handlers.onRotate).toHaveBeenCalledOnce()
  rerender(<Inspector {...handlers} selection={{ kind: 'wire', id: 'W1', color: WIRE_COLORS.Green }} />)
  expect(screen.queryByRole('button', { name: 'Rotate' })).not.toBeInTheDocument()
  fireEvent.click(button('Red'))
  expect(handlers.onWireColor).toHaveBeenCalledWith(WIRE_COLORS.Red)
  fireEvent.click(button('Move'))
  expect(handlers.onMove).toHaveBeenCalledOnce()
  fireEvent.click(button('Delete'))
  expect(handlers.onDelete).toHaveBeenCalledOnce()
})

test('counter inspector accepts whole edge counts and blocks fractional edits', () => {
  const onParams = vi.fn()
  render(
    <Inspector
      {...actions()}
      onParams={onParams}
      selection={{
        id: 'CNT1',
        kind: 'device',
        device: { model: 'counter', params: { high: 5, halfPeriod: 1 } },
      }}
    />,
  )
  const edges = screen.getByRole('spinbutton', { name: 'Edges per toggle' })
  expect(edges).toHaveAttribute('step', '1')
  fireEvent.change(edges, { target: { value: '1.5' } })
  expect(edges).toBeInvalid()
  fireEvent.click(button('Apply parameters'))
  expect(onParams).not.toHaveBeenCalled()
  fireEvent.change(edges, { target: { value: '3' } })
  fireEvent.click(button('Apply parameters'))
  expect(onParams).toHaveBeenCalledWith({ high: 5, halfPeriod: 3 })
})
