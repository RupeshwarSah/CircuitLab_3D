import { assert, expect, test } from 'vitest'
import { board } from '../../src/board'
import type { CircuitDocument, Measurement, MeterState } from '../../src/contracts'
import { solveCircuit } from '../../src/sim/led'
import { measure, seriesConnection } from '../../src/sim/meter'
import { buildNetlist } from '../../src/sim/topology'
import { battery, bridge, circuit, divider, ledLoop, near, resistor, wire } from './fixtures'

function probes(mode: MeterState['mode'], red: string, black: string | null): MeterState {
  return { mode, connection: 'probes', red, black }
}

function read(document: CircuitDocument, meter: MeterState, revision = 1) {
  const netlist = buildNetlist(document, board, seriesConnection(meter))
  const result = measure(netlist, solveCircuit(netlist, revision), meter)
  expect(result).toMatchObject({ solveId: revision, meter })
  return result
}

function reading(measurement: Measurement, expected: number) {
  assert(measurement.status === 'reading', JSON.stringify(measurement))
  near(measurement.value, expected)
}

function noReading(measurement: Measurement, status: 'invalid' | 'open' | 'incomplete') {
  expect(measurement.status).toBe(status)
  expect(measurement).not.toHaveProperty('value')
}

test('DC voltage has polarity and cannot compare unrelated battery negatives', () => {
  const doc = divider(true)
  reading(read(doc, probes('voltage', 'E5', 'E11')), 2.5)
  reading(read(doc, probes('voltage', 'E11', 'E5')), -2.5)
  noReading(read(doc, probes('voltage', 'E11', null)), 'incomplete')
  const isolated = circuit([...doc.components, battery('V2', 'F1', 'F11', 9)])
  noReading(read(isolated, probes('voltage', 'E11', 'J11'), 2), 'invalid')
})

test('continuity follows conductive groups and is recomputed after removing the rail bridge', () => {
  const empty = circuit([])
  reading(read(empty, probes('resistance', 'A1', 'E1')), 0)
  noReading(read(empty, probes('resistance', 'E1', 'F1')), 'open')
  const ends = probes('resistance', 'top.plus.1', 'top.plus.50')
  noReading(read(empty, ends), 'open')
  const bridged = circuit([], [wire('W', 'top.plus.25', 'top.plus.26')])
  reading(read(bridged, ends, 2), 0)
  noReading(read(empty, ends, 3), 'open')
})

test('resistance measures series and parallel networks and excludes powered or nonlinear paths', () => {
  const meter = probes('resistance', 'E1', 'E5')
  const pair = [resistor('R1', 'A1', 'A5'), resistor('R2', 'B5', 'B9')]
  reading(read(circuit(pair), probes('resistance', 'E9', 'E1')), 2000)
  const parallel = circuit(pair, [wire('W', 'D1', 'D9')])
  reading(read(parallel, meter), 500)
  const unequal = circuit([resistor('R1', 'A1', 'A5'), resistor('R2', 'B1', 'B5', 2000)])
  reading(read(unequal, meter), 2000 / 3)
  noReading(read(divider(true), meter), 'invalid')
  const withoutBattery = ledLoop(290).components.filter(part => part.kind !== 'battery')
  noReading(read(circuit(withoutBattery), meter), 'invalid')
})

test('guided current insertion follows pin orientation and leaves the original circuit intact', () => {
  const doc = divider(true)
  const before = buildNetlist(doc, board)
  const meter = (pin: 'a' | 'b'): MeterState => ({
    mode: 'current', connection: 'insertion', pin: { componentId: 'R1', pin },
  })
  reading(read(doc, meter('a')), 0.0025)
  reading(read(doc, meter('b'), 2), -0.0025)
  reading(read(divider(false), meter('b'), 3), 0)
  expect(buildNetlist(doc, board, seriesConnection(null))).toEqual(before)
})

test('all modes agree on the same bridge before and after supply removal', () => {
  const powered = bridge(true)
  reading(read(powered, probes('voltage', 'E5', 'E17')), 10 / 13)
  reading(read(powered, {
    mode: 'current', connection: 'insertion', pin: { componentId: 'link', pin: 'a' },
  }, 2), 0.010 / 13)
  const meter = probes('resistance', 'E1', 'E9')
  noReading(read(powered, meter, 3), 'invalid')
  // Source delivers 110/13 mA at 10 V, hence Req = 13000/11 Ω.
  reading(read(bridge(false), meter, 4), 13000 / 11)
})

test('the LED current measured at the anode changes sign when the LED reverses', () => {
  const meter: MeterState = {
    mode: 'current', connection: 'insertion', pin: { componentId: 'D1', pin: 'anode' },
  }
  reading(read(ledLoop(290), meter), 0.010)
  reading(read(ledLoop(290, true), meter, 2), -5 / (1e9 + 290))
})

test('manual ammeter completes an open return, rejects bypasses and detects a supply short', () => {
  const doc = divider(false)
  const meter = probes('current', 'E9', 'E11')
  reading(read(doc, meter), 0.0025)
  reading(read(doc, probes('current', 'E11', 'E9'), 2), -0.0025)
  reading(read(doc, probes('voltage', 'E9', 'E11'), 3), 5)
  noReading(read(divider(true), meter, 4), 'invalid')
  noReading(read(doc, probes('current', 'E1', 'E11'), 5), 'invalid')
  noReading(read(doc, probes('current', 'E9', null), 6), 'incomplete')
})

test('a solved current reading cannot be reused for reversed probe placement', () => {
  const meter = probes('current', 'E9', 'E11')
  const netlist = buildNetlist(divider(false), board, seriesConnection(meter))
  const simulation = solveCircuit(netlist, 1)
  reading(measure(netlist, simulation, meter), 0.0025)
  noReading(measure(netlist, simulation, probes('current', 'E11', 'E9')), 'invalid')
})
