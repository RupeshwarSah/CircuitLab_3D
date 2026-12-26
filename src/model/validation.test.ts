import { expect, test } from 'vitest'
import { board } from '../board'
import type { CircuitDocument, Component, Wire } from './circuit'
import { parseDocument, validateDocument } from './index'

const resistor = {
  kind: 'resistor', id: 'R1', resistanceOhms: 1_000, rotationDeg: 0, pins: { a: 'A1', b: 'A5' },
} as const satisfies Component
const led = {
  kind: 'led', id: 'L1', forwardVoltageVolts: 2, rotationDeg: 180, pins: { anode: 'C8', cathode: 'C7' },
} as const satisfies Component
const toggle = {
  kind: 'switch', id: 'S1', closed: false, rotationDeg: 270, pins: { a: 'C9', b: 'A9' },
} as const satisfies Component
const battery = {
  kind: 'battery', id: 'V1', voltageVolts: 5, rotationDeg: 0, pins: { positive: 'B1', negative: 'J63' },
} as const satisfies Component
const wire = {
  id: 'W1', start: 'top.plus.1', end: 'C1', color: '#01b3FF',
  bends: [{ xMm: 10, yMm: 20, heightMm: 4 }],
} as const satisfies Wire
const document: CircuitDocument = {
  schemaVersion: 1, boardLayoutId: 'bb830', components: [resistor, led, toggle, battery], wires: [wire],
}

test('imports an independent snapshot and accepts valid footprints and arbitrary battery leads', () => {
  expect(validateDocument(document, board)).toBeNull()
  const copy = parseDocument(document, board)
  expect(copy).toEqual(document)
  expect(copy.components[0]?.pins).not.toBe(resistor.pins)
  expect(copy.wires[0]?.bends).not.toBe(wire.bends)
})

test('uses physical spacing across the trench and between five-hole rail blocks', () => {
  const acrossTrench = { ...resistor, rotationDeg: 90, pins: { a: 'D1', b: 'F1' } } as const
  const acrossGap = { ...toggle, rotationDeg: 0, pins: { a: 'top.plus.5', b: 'top.plus.6' } } as const
  expect(validateDocument({ ...document, components: [acrossTrench, acrossGap] }, board)).toBeNull()
})

test('electrical shorts and redundant wires remain available for simulation diagnostics', () => {
  const short = { ...battery, pins: { positive: 'A1', negative: 'B1' } }
  const bypass = { ...wire, start: 'D1', end: 'E1' }
  expect(validateDocument({ ...document, components: [short], wires: [bypass] }, board)).toBeNull()
})

test.each<[Partial<CircuitDocument>, RegExp]>([
  [{ boardLayoutId: 'other' }, /board/],
  [{ components: [{ ...resistor, rotationDeg: 180 }] }, /180°/],
  [{ components: [{ ...toggle, pins: { a: 'C9', b: 'B9' } }] }, /270°/],
  [{ components: [{ ...led, rotationDeg: 90, pins: { anode: 'E1', cathode: 'F1' } }] }, /90°/],
  [{ components: [{ ...led, rotationDeg: 0, pins: { anode: 'top.plus.5', cathode: 'top.plus.6' } }] }, /0°/],
  [{ components: [{ ...battery, pins: { positive: 'A1', negative: 'A1' } }] }, /distinct/],
  [{ components: [{ ...resistor, pins: { a: 'A62', b: 'A66' } }] }, /unknown hole A66/],
  [{ components: [resistor, { ...led, pins: { anode: 'A2', cathode: 'A1' } }] }, /A1.*occupied/],
  [{ components: [battery, { ...led, id: battery.id }] }, /Duplicate ID/],
  [{ wires: [{ ...wire, id: resistor.id }] }, /Duplicate ID/],
  [{ wires: [wire, wire] }, /Duplicate ID/],
  [{ wires: [wire, { ...wire, id: 'W2', start: 'D1' }] }, /C1.*occupied/],
  [{ wires: [{ ...wire, start: 'B1' }] }, /B1.*occupied/],
  [{ wires: [{ ...wire, end: 'D0' }] }, /unknown hole D0/],
  [{ wires: [{ ...wire, end: wire.start }] }, /distinct/],
  [{ components: [{ ...resistor, id: '' }] }, /nonempty/],
  [{ components: [{ ...resistor, id: '@meter' }] }, /reserved/],
  [{ wires: [{ ...wire, id: '@wire' }] }, /reserved/],
  [{ wires: [{ ...wire, color: '#abc' }] }, /#rrggbb/],
  [{ wires: [{ ...wire, bends: [{ xMm: 5, yMm: 2, heightMm: -1 }] }] }, /heightMm/],
  [{ components: [{ ...resistor, resistanceOhms: 0 }] }, /Resistance/],
  [{ components: [{ ...led, forwardVoltageVolts: -1 }] }, /Forward voltage/],
  [{ components: [{ ...battery, voltageVolts: Infinity }] }, /voltageVolts/],
  [{ components: [{ ...resistor, resistanceOhms: NaN }] }, /resistanceOhms/],
])('edits and imports reject the same invalid document (%#)', (change, reason) => {
  const invalid = { ...document, ...change }
  const error = validateDocument(invalid, board)
  expect(error).toMatch(reason)
  expect(() => parseDocument(invalid, board)).toThrow(error ?? '')
})

test.each([
  null,
  { ...document, schemaVersion: 2 },
  { ...document, hover: 'A1' },
  { ...document, components: [{ ...toggle, closed: 'false' }] },
  { ...document, components: [{ ...led, pins: { a: 'A1', b: 'A2' } }] },
  { ...document, components: [{ ...battery, pins: { positive: 'A1' } }] },
  { ...document, components: [{ ...resistor, kind: 'capacitor' }] },
  { ...document, components: [{ ...resistor, rotationDeg: 45 }] },
  { ...document, components: [{ ...resistor, resistanceOhms: '1000' }] },
])('rejects malformed or incompatible imports (%#)', input => {
  expect(() => parseDocument(input, board)).toThrow()
})
