// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Measurement, MeterState } from '../contracts'
import { formatReading, MeterPanel } from './index'

afterEach(cleanup)

const meter = { mode: 'voltage', connection: 'probes', red: 'A1', black: 'E5' } as const
const callbacks = {
  onMode: vi.fn(), onProbe: vi.fn(), onSeries: vi.fn(), onSwap: vi.fn(), onClear: vi.fn(),
}
const props = { meter, ...callbacks, activeProbe: null, solveId: 3 }

function reading(value: number, state: MeterState = meter): Measurement {
  return { meter: state, status: 'reading', value, solveId: 3 }
}

test('autorange preserves polarity, SI prefixes, carry and zero', () => {
  const amps = { ...meter, mode: 'current' } as const
  const ohms = { ...meter, mode: 'resistance' } as const
  expect(formatReading(reading(2.5))).toBe('+2.500 V')
  expect(formatReading(reading(-0.0025, amps))).toBe('-2.500 mA')
  expect(formatReading(reading(5e-9, amps))).toBe('+5.000 nA')
  expect(formatReading(reading(0.99999))).toBe('+1.000 V')
  expect(formatReading(reading(-0, amps))).toBe('0.000 A')
  expect(formatReading(reading(500, ohms))).toBe('500.0 Ω')
  expect(formatReading(reading(2000, ohms))).toBe('2.000 kΩ')
  expect(formatReading({ status: 'open', meter: ohms, solveId: 3 })).toBe('OL')
  expect(formatReading(reading(NaN))).toBe('—')
})

test('a new solve, mismatched leads, incomplete probes and invalid results clear the reading', () => {
  const measurement = reading(2.5)
  const { rerender } = render(<MeterPanel {...props} measurement={measurement} />)
  const output = screen.getByRole('status', { name: 'Meter reading' })
  expect(output).toHaveTextContent('+2.500 V')
  rerender(<MeterPanel {...props} solveId={4} measurement={measurement} />)
  expect(output).toHaveTextContent('—')
  rerender(<MeterPanel {...props} meter={{ ...meter, red: 'A3' }} measurement={measurement} />)
  expect(output).toHaveTextContent('—')
  rerender(<MeterPanel {...props} measurement={{ ...props, status: 'incomplete' }} />)
  expect(output).toHaveTextContent('—')
  rerender(<MeterPanel {...props} measurement={{ ...props, status: 'invalid', reason: 'No shared reference' }} />)
  expect(screen.getByRole('alert')).toHaveTextContent('No shared reference')
  expect(output).toHaveTextContent('—')
})

test('probe and mode controls dispatch the intended actions, and the compact view keeps readings', () => {
  render(<MeterPanel {...props} activeProbe="red" measurement={reading(2.5)} />)
  const button = (name: string) => screen.getByRole('button', { name })
  expect(button('Red probe')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(button('Black probe'))
  expect(callbacks.onProbe).toHaveBeenCalledWith('black')
  fireEvent.click(button('Swap probes'))
  expect(callbacks.onSwap).toHaveBeenCalledOnce()
  fireEvent.click(button('Resistance'))
  expect(callbacks.onMode).toHaveBeenCalledWith('resistance')
  fireEvent.click(button('Collapse multimeter'))
  expect(screen.getByRole('status')).toHaveTextContent('+2.500 V')
  expect(screen.queryByRole('button', { name: 'Red probe' })).toBeNull()
})

test('series insertion can start without a selection and clears when removed', () => {
  const ammeter = { ...meter, mode: 'current' } as const
  const inserted = {
    mode: 'current', connection: 'insertion', pin: { componentId: 'R1', pin: 'a' },
  } as const
  const { rerender } = render(<MeterPanel {...props} meter={ammeter} measurement={null} />)
  fireEvent.click(screen.getByRole('button', { name: 'Insert in series' }))
  expect(callbacks.onSeries).toHaveBeenCalledOnce()
  rerender(<MeterPanel {...props} meter={inserted} measurement={reading(0.0025, inserted)} />)
  expect(screen.getByRole('status')).toHaveTextContent('+2.500 mA')
  expect(screen.getByText('R1 · a')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Remove meter' }))
  expect(callbacks.onClear).toHaveBeenCalledOnce()
})
