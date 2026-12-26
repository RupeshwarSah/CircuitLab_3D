import { describe, expect, test } from 'vitest'
import { board } from '../../board'
import type { CircuitDocument, Component, PinRef } from '../../model/circuit'
import { solveCircuit } from '../led'
import { buildNetlist } from '../topology'
import type { Measurement, MeterState } from './contracts'
import { measure, seriesConnection } from './index'

function circuit(...components: Component[]): CircuitDocument {
  return { schemaVersion: 1, boardLayoutId: board.id, components, wires: [] }
}

const first = {
  kind: 'resistor', id: 'R1', rotationDeg: 0, pins: { a: 'A1', b: 'A5' }, resistanceOhms: 1000,
} as const
const second = { ...first, id: 'R2', pins: { a: 'B5', b: 'B9' } }
const battery = {
  kind: 'battery', id: 'V1', rotationDeg: 0, pins: { positive: 'C1', negative: 'C9' }, voltageVolts: 5,
} as const
const divider = circuit(first, second, battery)
const openReturn = { ...battery, pins: { positive: 'C1', negative: 'C11' } }
const toggle = {
  kind: 'switch', id: 'S1', rotationDeg: 0, pins: { a: 'A9', b: 'A11' }, closed: true,
} as const

function probes(mode: MeterState['mode'], red: string | null, black: string | null): MeterState {
  return { mode, connection: 'probes', red, black }
}

function insert(componentId: string, pin: PinRef['pin']): MeterState {
  return { mode: 'current', connection: 'insertion', pin: { componentId, pin } }
}

function read(doc: CircuitDocument, meter: MeterState): Measurement {
  const nets = buildNetlist(doc, board, seriesConnection(meter))
  const measurement = measure(nets, solveCircuit(nets, 7), meter)
  expect(measurement).toMatchObject({ solveId: 7, meter })
  if (measurement.status !== 'reading') expect(measurement).not.toHaveProperty('value')
  return measurement
}

function check(result: Measurement, expected: number) {
  expect(result.status).toBe('reading')
  if (result.status === 'reading') {
    expect(Math.abs(result.value - expected)).toBeLessThanOrEqual(1e-12 + Math.abs(expected) * 1e-9)
  }
}

describe('temporary connections', () => {
  test('only complete current measurements add a series connection', () => {
    expect(seriesConnection(null)).toBeUndefined()
    expect(seriesConnection(probes('voltage', 'A1', 'E1'))).toBeUndefined()
    expect(seriesConnection(probes('resistance', 'A1', 'E1'))).toBeUndefined()
    expect(seriesConnection(probes('current', 'A1', null))).toBeUndefined()
    expect(seriesConnection(probes('current', 'D9', 'D11'))).toEqual({
      connection: 'probes', red: 'D9', black: 'D11',
    })
    expect(seriesConnection(insert('R1', 'b'))).toEqual({
      connection: 'insertion', pin: { componentId: 'R1', pin: 'b' },
    })
  })

  test.each(['current', 'resistance', 'voltage'] as const)('%s rejects missing contacts', mode => {
    expect(read(divider, probes(mode, null, 'D9')).status).toBe('incomplete')
    expect(read(divider, probes(mode, 'D9', null)).status).toBe('incomplete')
    expect(read(divider, probes(mode, 'not-a-hole', 'D9')).status).toBe('invalid')
  })
})

describe('DC voltage', () => {
  test('reports signed divider voltage, including the open return', () => {
    check(read(divider, probes('voltage', 'E5', 'E9')), 2.5)
    check(read(divider, probes('voltage', 'E9', 'E5')), -2.5)
    check(read(circuit(first, second, openReturn), probes('voltage', 'E5', 'E11')), 5)
    check(read(circuit(), probes('voltage', 'A1', 'E1')), 0)
  })

  test('unrelated references and failed islands cannot produce readings', () => {
    const fault = { ...battery, id: 'V2', pins: { positive: 'F2', negative: 'G2' } }
    const doc = circuit(...divider.components, fault)
    expect(read(doc, probes('voltage', 'H2', 'I2')).status).toBe('invalid')
    expect(read(doc, probes('voltage', 'H2', 'E1')).status).toBe('invalid')
    expect(read(doc, probes('voltage', 'A20', 'F20')).status).toBe('invalid')
    check(read(doc, probes('voltage', 'E5', 'E9')), 2.5)
  })
})

describe('resistance', () => {
  test('distinguishes shorted test leads, isolated strips and an open switch', () => {
    check(read(circuit(), probes('resistance', 'A1', 'E1')), 0)
    expect(read(circuit(), probes('resistance', 'E1', 'F1')).status).toBe('open')
    const meter = probes('resistance', 'E1', 'E11')
    expect(read(circuit(first, second, { ...toggle, closed: false }), meter).status).toBe('open')
    check(read(circuit(first, second, toggle), meter), 2000)
  })

  test('the test source finds parallel resistance in either direction without changing the base solve', () => {
    const parallel = { ...second, pins: { a: 'B1', b: 'B5' }, resistanceOhms: 2000 }
    const nets = buildNetlist(circuit(first, parallel), board)
    const simulation = solveCircuit(nets, 8)
    const before = structuredClone({ nets, simulation })
    for (const [red, black] of [['E1', 'E5'], ['E5', 'E1']] as const) {
      check(measure(nets, simulation, probes('resistance', red, black)), 2000 / 3)
    }
    expect({ nets, simulation }).toEqual(before)
  })

  test('finds equivalent resistance of an unbalanced bridge without a series/parallel shortcut', () => {
    const bridge = circuit(
      first, second,
      { ...first, id: 'R3', pins: { a: 'F1', b: 'F5' }, resistanceOhms: 2000 },
      { ...second, id: 'R4', pins: { a: 'G5', b: 'G9' } },
      { ...first, id: 'R5', pins: { a: 'E5', b: 'G5' }, rotationDeg: 90 },
    )
    const doc = { ...bridge, wires: [
      { id: 'W1', start: 'D1', end: 'H1', color: '#008080', bends: [] },
      { id: 'W2', start: 'D9', end: 'H9', color: '#008080', bends: [] },
    ] }
    // At 10 V the two legs draw 70/13 and 40/13 mA from the source.
    check(read(doc, probes('resistance', 'E1', 'E9')), 13000 / 11)
  })

  test('rejects powered and LED networks while allowing unrelated resistors', () => {
    const led = {
      kind: 'led', id: 'D1', rotationDeg: 0, pins: { anode: 'F1', cathode: 'F2' }, forwardVoltageVolts: 2,
    } as const
    const doc = circuit(led, first)
    expect(read(doc, probes('resistance', 'G1', 'G2'))).toMatchObject({
      status: 'invalid', reason: expect.stringMatching(/LED/),
    })
    expect(read(divider, probes('resistance', 'D1', 'D9'))).toMatchObject({
      status: 'invalid', reason: expect.stringMatching(/battery/),
    })
    expect(read(divider, probes('resistance', 'F1', 'D5')).status).toBe('invalid')
    check(read(doc, probes('resistance', 'D1', 'D5')), 1000)
  })
})

describe('DC current', () => {
  test('manual red and black probes bridge a gap only until removed', () => {
    const doc = circuit(first, second, openReturn)
    const before = buildNetlist(doc, board)
    check(read(doc, probes('current', 'E9', 'E11')), 0.0025)
    check(read(doc, probes('current', 'E11', 'E9')), -0.0025)
    expect(buildNetlist(doc, board)).toEqual(before)
    check(read(doc, probes('voltage', 'E5', 'E11')), 5)
  })

  test('guided current is positive into a pin, including an open or closed switch', () => {
    check(read(divider, insert('R1', 'a')), 0.0025)
    check(read(divider, insert('R1', 'b')), -0.0025)
    check(read(divider, insert('V1', 'positive')), -0.0025)
    check(read(circuit(first, second, openReturn, toggle), insert('S1', 'a')), 0.0025)
    check(read(circuit(first, second, openReturn, { ...toggle, closed: false }), insert('S1', 'a')), 0)
  })

  test('guided insertion measures the LED operating point in either direction', () => {
    const doc = circuit(
      { ...first, resistanceOhms: 290 },
      { ...battery, pins: { positive: 'C1', negative: 'C6' } },
      { kind: 'led', id: 'D1', rotationDeg: 0, pins: { anode: 'B5', cathode: 'B6' }, forwardVoltageVolts: 2 },
    )
    check(read(doc, insert('D1', 'anode')), 0.01)
    check(read(doc, insert('D1', 'cathode')), -0.01)
  })

  test('rejects bypassed probes, supply shorts and redundant ideal source loops', () => {
    expect(read(divider, probes('current', 'D5', 'E5'))).toMatchObject({
      status: 'invalid', reason: expect.stringMatching(/bypass/i),
    })
    expect(read(divider, probes('current', 'E1', 'E9'))).toMatchObject({
      status: 'invalid', reason: expect.stringMatching(/short/i),
    })
    const parallel = { ...battery, id: 'V2', pins: { positive: 'D1', negative: 'D9' } }
    expect(read(circuit(battery, parallel, first, second), insert('V1', 'positive'))).toMatchObject({
      status: 'invalid', reason: expect.stringMatching(/indeterminate/i),
    })
  })

  test('cannot reuse a stale connection when a pin disappears or probe order changes', () => {
    expect(read(divider, insert('gone', 'a')).status).toBe('invalid')
    const doc = circuit(first, second, openReturn)
    const nets = buildNetlist(doc, board, seriesConnection(probes('current', 'E9', 'E11')))
    const simulation = solveCircuit(nets, 9)
    const reversed = probes('current', 'E11', 'E9')
    expect(measure(nets, simulation, reversed)).toMatchObject({
      solveId: 9, meter: reversed, status: 'invalid',
    })
    expect(measure(nets, simulation, probes('voltage', 'E9', 'E11')).status).toBe('invalid')
    expect(measure(nets, simulation, probes('resistance', 'E9', 'E11')).status).toBe('invalid')
  })
})
