import { describe, expect, it } from 'vitest'
import type { Branch, CircuitResult, Netlist } from '../contracts'
import { solveLinear } from './index'

const battery = (id: string, voltageVolts: number, from = 'p', to = 'g'): Branch =>
  ({ id, kind: 'battery', from, to, voltageVolts })
const resistor = (id: string, resistanceOhms: number, from = 'p', to = 'g'): Branch =>
  ({ id, kind: 'resistor', from, to, resistanceOhms })
const meter: Branch = { kind: 'meterSource', id: '@meter', from: 'p', to: 'm', voltageVolts: 0 }
const led: Branch = { kind: 'led', id: 'D', from: 'm', to: 'g', forwardVoltageVolts: 2 }

function island(...branches: Branch[]): Netlist['circuits'][number] {
  const nets = [...new Set(['g', ...branches.flatMap(b => [b.from, b.to])])]
  return { referenceNetId: 'g', nets, branches }
}

function solved(result: CircuitResult) {
  if (result.status !== 'solved') throw new Error(JSON.stringify(result.diagnostics))
  return result.readings
}

function failed(result: CircuitResult, code: string) {
  expect(result.status).toBe('failed')
  expect(result).not.toHaveProperty('readings')
  expect(result.diagnostics).toContainEqual(expect.objectContaining({ severity: 'error', code }))
}

function near(actual: number | null | undefined, expected: number, absolute = 1e-12) {
  expect(typeof actual).toBe('number')
  expect(Math.abs(actual! - expected)).toBeLessThanOrEqual(absolute + 1e-10 * Math.abs(expected))
}

describe('modified nodal analysis', () => {
  it.each([[5, 1000, 0.005], [9, 3000, 0.003]])(
    'balances signed current and power at %d V across %d ohms',
    (volts, ohms, amps) => {
      const { branches: b } = solved(solveLinear(island(battery('V', volts), resistor('R', ohms))))
      near(b.R!.currentAmps, amps)
      near(b.V!.currentAmps, -amps)
      near(b.R!.powerWatts, volts * amps)
      near(b.V!.powerWatts, -volts * amps)
    },
  )

  it('solves the divider, opens its return, and restores the original solution', () => {
    const divider = island(battery('V', 5), resistor('A', 1000, 'p', 'm'), resistor('B', 1000, 'm'))
    const before = solved(solveLinear(divider))
    near(before.voltageVolts.m, 2.5)
    for (const id of ['A', 'B']) {
      near(before.branches[id]!.currentAmps, 0.0025)
      near(before.branches[id]!.powerWatts, 0.00625)
    }
    const open = island(battery('V', 5), resistor('A', 1000, 'p', 'm'), resistor('B', 1000, 'm', 'end'))
    const after = solved(solveLinear(open))
    near(after.voltageVolts.m, 5)
    near(after.voltageVolts.end, 5)
    for (const b of Object.values(after.branches)) near(b.currentAmps, 0)
    expect(solved(solveLinear(divider))).toEqual(before)
  })

  it('solves a loaded bridge independent of net and branch order', () => {
    const bridge = island(
      battery('V', 10),
      resistor('A', 1000, 'p', 'a'), resistor('B', 1000, 'a'),
      resistor('C', 2000, 'p', 'b'), resistor('D', 1000, 'b'),
      resistor('link', 1000, 'a', 'b'),
    )
    for (const circuit of [bridge, {
      ...bridge, nets: [...bridge.nets].reverse(), branches: [...bridge.branches].reverse(),
    }]) {
      const { branches, voltageVolts } = solved(solveLinear(circuit))
      near(voltageVolts.a, 60 / 13)
      near(voltageVolts.b, 50 / 13)
      near(branches.link!.currentAmps, 0.01 / 13)
      near(branches.V!.powerWatts, -1.1 / 13)
      const power = Object.values(branches).reduce((sum, b) => sum + b.powerWatts!, 0)
      near(power, 0)
    }
  })

  it('handles isolated contacts, bypassed resistors and unpowered networks', () => {
    expect(solved(solveLinear(island()))).toEqual({ voltageVolts: { g: 0 }, branches: {} })
    const circuit = island(resistor('R', 2000), resistor('shunt', 1, 'p', 'p'))
    const { voltageVolts, branches } = solved(solveLinear(circuit))
    near(voltageVolts.p, 0)
    near(branches.shunt!.currentAmps, 0)
  })

  it('solves a series chain spanning all 134 conductive groups', () => {
    const nets = Array.from({ length: 134 }, (_, index) => String(index))
    const branches = [
      battery('V', 5, '133', '0'),
      ...nets.slice(1).map((from, i) => resistor(from, 1000, from, String(i))),
    ]
    const result = solved(solveLinear({ referenceNetId: '0', nets, branches }))
    for (const id of nets.slice(1)) {
      near(result.voltageVolts[id], 5 * Number(id) / 133)
      near(result.branches[id]!.currentAmps, 0.005 / 133)
    }
  })

  it('allows arbitrary string IDs without treating them as inherited properties', () => {
    const circuit = island(battery('constructor', 5, '__proto__'), resistor('__proto__', 1000, '__proto__'))
    const { voltageVolts, branches } = solved(solveLinear(circuit))
    near(voltageVolts['__proto__'], 5)
    near(branches['__proto__']!.currentAmps, 0.005)
  })
})

describe('ideal source constraints', () => {
  it('pivots when the entire circuit consists of independent ideal sources', () => {
    const { voltageVolts, branches } = solved(solveLinear(island(
      battery('V1', 5), battery('V2', 2, 'p', 'm'),
    )))
    near(voltageVolts.m, 3)
    near(branches.V1!.currentAmps, 0)
    near(branches.V2!.currentAmps, 0)
  })

  it('distinguishes shorted batteries from conflicting ideal voltages', () => {
    failed(solveLinear(island(battery('V', 5, 'g', 'g'))), 'source-short')
    failed(solveLinear(island(battery('V', 5), battery('W', 6))), 'contradictory-source')
    failed(solveLinear(island(
      battery('V', 5), battery('W', 2, 'p', 'm'), battery('U', 4, 'm'),
    )), 'contradictory-source')
  })

  it('returns the load current but no individual source currents for parallel supplies', () => {
    const result = solveLinear(island(battery('V', 5), battery('W', 5), resistor('R', 1000)))
    const { branches } = solved(result)
    expect(result.diagnostics).toEqual([
      { severity: 'warning', code: 'redundant-source', componentIds: ['V', 'W'] },
    ])
    near(branches.R!.currentAmps, 0.005)
    for (const id of ['V', 'W']) {
      expect(branches[id]).toEqual({ currentAmps: null, powerWatts: null })
    }
  })

  it('only hides currents on cycles, including overlapping and reversed loops', () => {
    const network = island(
      battery('A', 5), battery('B', 3, 'm'), battery('C', 2, 'p', 'm'),
      battery('D', -3, 'g', 'm'), battery('tail', 1, 'out', 'p'), resistor('R', 1000, 'out'),
    )
    const { branches } = solved(solveLinear(network))
    for (const id of ['A', 'B', 'C', 'D']) expect(branches[id]!.currentAmps).toBeNull()
    near(branches.tail!.currentAmps, -0.006)
    near(branches.R!.currentAmps, 0.006)
  })

  it('tolerates floating point roundoff in source loops', () => {
    const { voltageVolts } = solved(solveLinear(island(
      battery('A', 0.1, 'p', 'm'), battery('B', 0.2, 'm'), battery('C', 0.3),
    )))
    near(voltageVolts.p, 0.3)
  })
})

describe('measurement and fixed LED states', () => {
  it('inserts a signed 0 V ammeter and rejects a source conflict', () => {
    const circuit = island(battery('V', 5), meter, resistor('R', 1000, 'm'))
    near(solved(solveLinear(circuit)).branches['@meter']!.currentAmps, 0.005)
    const reversed = island(battery('V', 5), { ...meter, from: 'm', to: 'p' }, resistor('R', 1000, 'm'))
    near(solved(solveLinear(reversed)).branches['@meter']!.currentAmps, -0.005)
    failed(solveLinear(island(battery('V', 5), { ...meter, to: 'g' })), 'contradictory-source')
    const bypass = solved(solveLinear(island({ ...meter, from: 'g', to: 'g' })))
    expect(bypass.branches['@meter']!.currentAmps).toBeNull()
  })

  it('accounts for a temporary 1 mA current source in KCL and power', () => {
    const network = island(resistor('R1', 1000), resistor('R2', 2000))
    const test = { from: 'g', to: 'p', currentAmps: 0.001 }
    const result = solved(solveLinear(network, undefined, test))
    near(result.voltageVolts.p, 2 / 3)
    near(result.branches.R1!.currentAmps, 0.002 / 3)
    near(result.branches.R2!.currentAmps, 0.001 / 3)
    near(solved(solveLinear(network)).voltageVolts.p, 0)
  })

  it('uses 1 GΩ when off and a 2 V offset plus 10 Ω when conducting', () => {
    const circuit = island(battery('V', 5), resistor('R', 290, 'p', 'm'), led)
    near(solved(solveLinear(circuit)).branches.D!.currentAmps, 5 / (1e9 + 290), 1e-17)
    const on = solved(solveLinear(circuit, new Set(['D'])))
    near(on.voltageVolts.m, 2.1)
    near(on.branches.D!.currentAmps, 0.01)
    near(on.branches.D!.powerWatts, 0.021)
  })
})

describe('invalid and unreliable inputs', () => {
  it.each([0, -1, NaN, Infinity])('rejects a %s ohm resistor', resistance => {
    failed(solveLinear(island(resistor('R', resistance))), 'invalid-netlist')
  })

  it('reports invalid IDs, values and missing endpoints', () => {
    const base = island(battery('V', 5))
    failed(solveLinear({ ...base, nets: ['g', 'g', 'p'] }), 'invalid-netlist')
    failed(solveLinear({ ...base, nets: ['g'] }), 'invalid-netlist')
    failed(solveLinear({ ...base, referenceNetId: 'missing' }), 'invalid-netlist')
    failed(solveLinear(island(battery('V', 5), resistor('V', 1000))), 'invalid-netlist')
    failed(solveLinear(island(battery('V', NaN))), 'invalid-netlist')
    failed(solveLinear(base, undefined, { from: 'g', to: 'missing', currentAmps: 1 }), 'invalid-netlist')
  })

  it('withholds readings from a disconnected subgraph without a reference', () => {
    failed(solveLinear(island(resistor('floating', 100, 'a', 'b'))), 'singular')
  })

  it('withholds readings on overflow or an unreliable pivot', () => {
    failed(solveLinear(island(battery('V', 5), resistor('R', Number.MIN_VALUE))), 'unreliable')
    failed(solveLinear(island(battery('V', 5), resistor('R', 1e-18))), 'unreliable')
    failed(solveLinear(island(battery('V', 1e308), resistor('R', 1))), 'unreliable')
  })

  it('rejects cancellation in a resistor drop that breaks current balance', () => {
    // Near 5 V a 5 femtovolt drop cannot resolve the 5 nA path current to 1 pA.
    const circuit = island(
      battery('V', 5), resistor('A', 1e-6, 'p', 'm'), resistor('B', 1e9, 'm'),
    )
    failed(solveLinear(circuit), 'unreliable')
  })
})
