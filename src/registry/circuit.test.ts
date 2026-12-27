import { expect, test } from 'vitest'
import { board } from '../board'
import { parseDocument } from '../model'
import type { Component } from '../model/circuit'
import { frequencyResponse, transient } from '../sim/advanced'
import { solveCircuit } from '../sim/led'
import { buildNetlist } from '../sim/topology'
import { defaults, registry, type DeviceModel } from './index'

// Fixture uses each real library footprint on row A. Bias pins in their
// documented order using ideal supplies returned to strip 20. Leave null
// terminals open, making a disconnected or incorrectly keyed pin visible.
function fixture(model: DeviceModel, bias: (number | null)[]) {
  const { pins } = registry[model]
  expect(pins).toHaveLength(bias.length)
  const components: Component[] = [
    {
      kind: 'device',
      id: 'X',
      model,
      params: defaults(model),
      rotationDeg: 0,
      pins: Object.fromEntries(pins.map((p) => [p.key, 'A' + (10 + p.x)]).reverse()),
    },
  ]
  bias.forEach((voltageVolts, i) => {
    if (voltageVolts !== null)
      components.push({
        kind: 'battery',
        id: 'V' + i,
        voltageVolts,
        rotationDeg: 0,
        pins: { positive: 'B' + (10 + pins[i]!.x), negative: 'ABCDE'[i] + '20' },
      })
  })
  return parseDocument({ schemaVersion: 1, boardLayoutId: board.id, components, wires: [] }, board)
}

function read(model: DeviceModel, bias: (number | null)[]) {
  const netlist = buildNetlist(fixture(model, bias), board)
  const result = solveCircuit(netlist, 1).circuits
  expect(result).toHaveLength(1)
  const island = result[0]!
  expect(island.diagnostics).toEqual([])
  return {
    volts: (column: number) => island.readings!.voltageVolts[netlist.netByHole['A' + column]!]!,
    current: island.readings!.branches.X!.currentAmps,
  }
}

test('the wiper divides and the rectifier and Zener knees face opposite directions', () => {
  expect(read('potentiometer', [5, null, 0]).volts(11)).toBeCloseTo(2.5, 8)
  expect(read('diode', [0.72, 0]).current).toBeCloseTo(0.01, 8)
  expect(read('zener', [0, 5.15]).current).toBeCloseTo(-0.01, 8)
})

test('transistor currents enter the collector or drain', () => {
  expect(read('npn', [5, 0.71, 0]).current).toBeCloseTo(0.002, 8)
  expect(read('pnp', [0, 4.29, 5]).current).toBeCloseTo(-0.002, 8)
  expect(read('nmos', [5, 2.1, 0]).current).toBeCloseTo(0.5 * 0.1 * (2.1 - 2) ** 2, 8)
})

test('analog IC input order controls the open-circuit output', () => {
  expect(read('opamp', [0.00002, 0, null]).volts(12)).toBeCloseTo(2, 8)
  expect(read('comparator', [0, 1, null]).volts(12)).toBeCloseTo(-12, 8)
})

test('all single gates respond to all static input combinations', () => {
  for (const a of [0, 5]) {
    expect(read('not', [a, null]).volts(11)).toBe(5 - a)
    for (const b of [0, 5]) {
      expect(read('and', [a, b, null]).volts(12)).toBe(Math.min(a, b))
      expect(read('or', [a, b, null]).volts(12)).toBe(Math.max(a, b))
      expect(read('xor', [a, b, null]).volts(12)).toBe(Math.abs(a - b))
    }
  }
})

test.each(['ac', 'generator'] as const)('%s defaults produce a 1 V peak at 250 µs', (model) => {
  const { traces, diagnostics } = transient(fixture(model, [null, null]), {
    duration: 0.001,
    samples: 41,
    probes: [{ red: 'C10', black: 'C12' }],
  })
  expect(diagnostics).toEqual([])
  expect(traces[0]![10]).toBeCloseTo(1, 8)
  expect(traces[0]![30]).toBeCloseTo(-1, 8)
})

test.each(['capacitor', 'inductor'] as const)(
  '%s draws the expected AC current at ω=1000 rad/s',
  (model) => {
    const { diagnostics, magnitudeDb, phaseDeg } = frequencyResponse(fixture(model, [1, 0]), {
      frequencies: [1000 / (2 * Math.PI)],
      sourceId: 'V0',
      probe: { current: 'X' },
    })
    expect(diagnostics).toEqual([])
    expect(magnitudeDb[0]).toBeCloseTo(model === 'capacitor' ? -60 : -20, 8)
    expect(phaseDeg[0]).toBeCloseTo(model === 'capacitor' ? 90 : -90, 8)
  },
)

test.each(['dflip', 'counter'] as const)('%s captures positive edges of a real sine source', (model) => {
  const flip = model === 'dflip'
  // With a 5 V peak and 2.5 V threshold the first rising edge is at T/12.
  const setup = fixture(model, flip ? [5, null, null] : [null, 0, null])
  const clock: Component = {
    kind: 'device',
    model: 'ac',
    id: 'CLK',
    rotationDeg: 0,
    pins: { a: 'A30', b: 'A32' },
    params: { ...defaults('ac'), amplitude: 5 },
  }
  const doc = parseDocument(
    {
      ...setup,
      components: [...setup.components, clock],
      wires: [
        { id: 'CLK1', start: 'C30', end: flip ? 'C11' : 'C10', color: '#2288ff', bends: [] },
        { id: 'GND', start: 'C32', end: 'C20', color: '#111111', bends: [] },
      ],
    },
    board,
  )
  const { traces, diagnostics } = transient(doc, {
    duration: 0.003,
    samples: 301,
    probes: [{ red: 'E12', black: 'E20' }],
  })
  expect(diagnostics).toEqual([])
  expect([0, 20, 80, 120, 180, 220].map((i) => traces[0]![i])).toEqual(
    flip ? [0, 5, 5, 5, 5, 5] : [0, 5, 5, 0, 0, 5],
  )
})

test('555 astable output period follows the two resistors and storage capacitor', () => {
  const setup = fixture('timer', [null, null, null])
  const doc = parseDocument(
    {
      ...setup,
      components: [
        ...setup.components,
        {
          kind: 'battery',
          id: 'V1',
          voltageVolts: 5,
          pins: { positive: 'A15', negative: 'A9' },
          rotationDeg: 0,
        },
        { kind: 'resistor', id: 'R1', resistanceOhms: 10000, pins: { a: 'B11', b: 'B15' }, rotationDeg: 0 },
        { kind: 'resistor', id: 'R2', resistanceOhms: 10000, pins: { a: 'H10', b: 'H14' }, rotationDeg: 0 },
        {
          kind: 'device',
          model: 'capacitor',
          id: 'C1',
          params: defaults('capacitor'),
          pins: { a: 'D10', b: 'D9' },
          rotationDeg: 180,
        },
      ],
      wires: [
        { id: 'W1', start: 'F10', end: 'C10', color: '#2288ff', bends: [] },
        { id: 'W2', start: 'F14', end: 'C11', color: '#2255ff', bends: [] },
      ],
    },
    board,
  )
  const { traces, diagnostics, time } = transient(doc, {
    duration: 0.08,
    samples: 4001,
    probes: [{ red: 'E12', black: 'E9' }],
  })
  expect(diagnostics).toEqual([])
  const falls = time.filter((_, i) => i > 0 && traces[0]![i - 1]! > 2.5 && traces[0]![i]! < 2.5)
  const period = Math.LN2 * (10000 + 2 * 10000) * 1e-6
  expect(falls.length).toBeGreaterThanOrEqual(3)
  expect(Math.abs((falls[2]! - falls[1]!) / period - 1)).toBeLessThan(0.02)
})
