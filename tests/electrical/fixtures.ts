import { assert, expect } from 'vitest'
import { board } from '../../src/board'
import type { CircuitDocument, Component, Wire } from '../../src/contracts'
import { parseDocument } from '../../src/model'

// Use distinct physical sockets, even when two terminals share a conductive strip.
export function circuit(components: Component[], wires: Wire[] = []): CircuitDocument {
  return parseDocument({ schemaVersion: 1, boardLayoutId: board.id, components, wires }, board)
}

export function battery(id: string, positive: string, negative: string, volts: number): Component {
  return { id, kind: 'battery', rotationDeg: 0, pins: { positive, negative }, voltageVolts: volts }
}

export function resistor(id: string, a: string, b: string, ohms = 1000): Component {
  return { id, kind: 'resistor', rotationDeg: 0, pins: { a, b }, resistanceOhms: ohms }
}

export function wire(id: string, start: string, end: string): Wire {
  return { id, start, end, color: '#008080', bends: [] }
}

export function divider(closed: boolean): CircuitDocument {
  return circuit([
    battery('V1', 'A1', 'A11', 5),
    resistor('R1', 'B1', 'B5'),
    resistor('R2', 'C5', 'C9'),
    { id: 'S1', kind: 'switch', rotationDeg: 0, pins: { a: 'D9', b: 'D11' }, closed },
  ])
}

export function bridge(powered: boolean): CircuitDocument {
  // Both legs run left to right. The 25–29 resistor links their midpoints.
  return circuit([
    ...(powered ? [battery('V', 'A1', 'A9', 10)] : []),
    resistor('L1', 'B1', 'B5'), resistor('L2', 'C5', 'C9'),
    resistor('R1', 'B13', 'B17', 2000), resistor('R2', 'C17', 'C21'),
    resistor('link', 'A25', 'A29'),
  ], [
    wire('supply', 'D1', 'D13'), wire('return', 'D9', 'D21'),
    wire('left', 'D5', 'B25'), wire('right', 'D17', 'B29'),
  ])
}

export function ledLoop(ohms: number, reversed = false): CircuitDocument {
  return circuit([
    battery('V1', 'A1', 'A6', 5),
    resistor('R1', 'B1', 'B5', ohms),
    {
      id: 'D1', kind: 'led', rotationDeg: reversed ? 180 : 0, forwardVoltageVolts: 2,
      pins: reversed ? { anode: 'C6', cathode: 'C5' } : { anode: 'C5', cathode: 'C6' },
    },
  ])
}

// Absolute tolerance in the measured SI unit, plus a relative allowance of 1 ppb.
export function near(actual: unknown, expected: number, absolute = 1e-12): void {
  assert(typeof actual === 'number', 'Expected a numeric reading')
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(absolute + 1e-9 * Math.abs(expected))
}
