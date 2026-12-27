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
