import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Branch, CircuitResult, Netlist } from '../contracts'
import * as linear from '../linear'
import { ledBrightness, solveCircuit } from './index'

type Island = Netlist['circuits'][number]

const battery: Branch = { id: 'B', kind: 'battery', from: 'p', to: 'g', voltageVolts: 5 }
const led: Branch = { id: 'D', kind: 'led', from: 'x', to: 'g', forwardVoltageVolts: 2 }

function series(resistanceOhms: number, reverse = false): Island {
  return {
    referenceNetId: 'g',
    nets: ['p', 'x', 'g'],
    branches: [
      battery,
      { id: 'R', kind: 'resistor', from: 'p', to: 'x', resistanceOhms },
      reverse ? { ...led, from: 'g', to: 'x' } : led,
    ],
  }
}

function solved(island: Island) {
  const result = solveCircuit({ netByHole: {}, circuits: [island] }, 17)
  expect(result.solveId).toBe(17)
  const [circuit] = result.circuits
  if (circuit?.status !== 'solved') throw new Error(JSON.stringify(circuit?.diagnostics))
  return circuit
}

afterEach(() => vi.restoreAllMocks())

describe('educational LED model', () => {
  it.each([
    [290, 0.01, 2.1],
    [140, 0.02, 2.2],
    [90, 0.03, 2.3],
  ])('solves a 5 V source, %i Ω and a forward LED', (ohms, amps, volts) => {
    const { readings, diagnostics } = solved(series(ohms))
    expect(readings.voltageVolts.x).toBeCloseTo(volts, 9)
    expect(readings.branches.D?.currentAmps).toBeCloseTo(amps, 10)
    expect(readings.branches.R?.currentAmps).toBeCloseTo(amps, 10)
    expect(readings.branches.D?.powerWatts).toBeCloseTo(volts * amps, 10)
    expect(diagnostics).toEqual(amps > 0.02
      ? [{ severity: 'warning', code: 'led-overload', componentIds: ['D'] }]
      : [])
  })

  it('retains signed reverse leakage without producing light', () => {
    const { readings, diagnostics } = solved(series(290, true))
    const current = readings.branches.D?.currentAmps
    expect(current).toBeCloseTo(-5 / (1e9 + 290), 13)
    expect(ledBrightness(current)).toBe(0)
    expect(diagnostics).toEqual([])
  })

  it('keeps an LED dark at threshold and below it', () => {
    for (const voltageVolts of [1.5, 2]) {
      const { readings } = solved({
        ...series(290),
        branches: [{ ...battery, voltageVolts }, ...series(290).branches.slice(1)],
      })
      const current = readings.branches.D?.currentAmps
      expect(current).toBeCloseTo(voltageVolts / (1e9 + 290), 13)
      expect(ledBrightness(current)).toBe(0)
    }
  })

  it('does not retain a previous lit state after the supply is disconnected', () => {
    const connected = series(290)
    const before = solved(connected)
    expect(ledBrightness(before.readings.branches.D?.currentAmps)).toBeGreaterThan(0)
    const after = solved({ ...connected, branches: connected.branches.slice(1) })
    expect(after.readings.branches.D?.currentAmps).toBeCloseTo(0, 12)
    expect(ledBrightness(after.readings.branches.D?.currentAmps)).toBe(0)
    expect(ledBrightness(undefined)).toBe(0)
    expect(ledBrightness(null)).toBe(0)
  })

  it('increases brightness with forward current and caps light without clipping current', () => {
    expect(ledBrightness(0.001)).toBeGreaterThan(0)
    expect(ledBrightness(0.001)).toBeLessThan(ledBrightness(0.01))
    expect(ledBrightness(0.03)).toBe(1)
  })

  it('accounts for both forward drops and dynamic resistances in a series chain', () => {
    const { readings, diagnostics } = solved({
      ...series(80),
      nets: ['g', 'p', 'x', 'y'],
      branches: [
        ...series(80).branches.slice(0, 2),
        { ...led, to: 'y' },
        { ...led, id: 'D2', from: 'y' },
      ],
    })
    // (5 V − 2 × 2 V) / (80 Ω + 2 × 10 Ω)
    expect(readings.voltageVolts.x).toBeCloseTo(4.2, 9)
    expect(readings.voltageVolts.y).toBeCloseTo(2.1, 9)
    expect(readings.branches.D?.currentAmps).toBeCloseTo(0.01, 10)
    expect(readings.branches.D2?.currentAmps).toBeCloseTo(0.01, 10)
    expect(diagnostics).toEqual([])
  })

  it('keeps linear faults distinct from LED convergence errors', () => {
    const base = series(290)
    const fault = { ...base, branches: [{ ...battery, from: 'g' }, ...base.branches.slice(1)] }
    const [result] = solveCircuit({ netByHole: {}, circuits: [fault] }, 5).circuits
    expect(result?.status).toBe('failed')
    expect(result?.diagnostics[0]?.code).toBe('source-short')
    expect(result).not.toHaveProperty('readings')
  })

  it('reports only overloaded LEDs and preserves existing source warnings', () => {
    const base = series(90)
    const { diagnostics, readings } = solved({
      ...base,
      branches: [
        ...base.branches,
        { ...battery, id: 'B2' },
        { ...led, id: 'D2', from: 'g', to: 'x' },
      ],
    })
    expect(diagnostics.map(d => d.code)).toEqual(['redundant-source', 'led-overload'])
    expect(diagnostics[1]?.componentIds).toEqual(['D'])
    expect(readings.branches.B?.currentAmps).toBeNull()
    expect(ledBrightness(readings.branches.D2?.currentAmps)).toBe(0)
  })

  it('allows an initially forward-biased LED to switch off under load', () => {
    // The first pass has x ≈ 5 V and y ≈ 2.5 V. D loads x to about 2.1 V.
    const base = series(290)
    const { readings, diagnostics } = solved({
      ...base,
      nets: [...base.nets, 'y'],
      branches: [
        ...base.branches,
        { id: 'R2', kind: 'resistor', from: 'x', to: 'y', resistanceOhms: 10000 },
        { id: 'R3', kind: 'resistor', from: 'y', to: 'g', resistanceOhms: 10000 },
        { ...led, id: 'D2', from: 'y' },
      ],
    })
    expect(readings.voltageVolts.x).toBeCloseTo(2.099, 4)
    expect(readings.voltageVolts.y).toBeCloseTo(1.0495, 4)
    expect(ledBrightness(readings.branches.D?.currentAmps)).toBeGreaterThan(0)
    expect(ledBrightness(readings.branches.D2?.currentAmps)).toBe(0)
    expect(diagnostics).toEqual([])
  })
})

describe('iteration safeguards', () => {
  // Force inconsistent intermediate states independently of the MNA implementation.
  function intermediate(voltageVolts: Record<string, number>): CircuitResult {
    return {
      referenceNetId: 'g',
      status: 'solved',
      diagnostics: [],
      readings: { voltageVolts, branches: {} },
    }
  }

  it('detects repeated states and withholds readings only for the failed island', () => {
    const solve = vi.spyOn(linear, 'solveLinear')
      .mockReturnValueOnce(intermediate({ g: 0, x: 3 }))
      .mockReturnValueOnce(intermediate({ g: 0, x: 1 }))
    const other: Island = { referenceNetId: 'z', nets: ['z'], branches: [] }
    const { circuits } = solveCircuit({ netByHole: {}, circuits: [series(290), other] }, 2)
    expect(solve).toHaveBeenCalledTimes(3)
    expect(circuits[0]).toEqual({
      referenceNetId: 'g',
      status: 'failed',
      diagnostics: [{ severity: 'error', code: 'led-nonconvergence', componentIds: ['D'] }],
    })
    expect(circuits[1]?.status).toBe('solved')
  })

  it('stops at 32 solves even with a fresh state at each step', () => {
    const branches = Array.from({ length: 33 }, (_, i) => ({ ...led, id: 'D' + i, from: 'x' + i }))
    const island = { referenceNetId: 'g', nets: ['g', ...branches.map(d => d.from)], branches }
    let step = 0
    const solve = vi.spyOn(linear, 'solveLinear').mockImplementation(() => {
      step++
      return intermediate({ g: 0, ...Object.fromEntries(branches.map((d, i) => [d.from, i < step ? 3 : 0])) })
    })
    const [result] = solveCircuit({ netByHole: {}, circuits: [island] }, 1).circuits
    expect(solve).toHaveBeenCalledTimes(32)
    expect(result?.status).toBe('failed')
    expect(result?.diagnostics[0]?.code).toBe('led-nonconvergence')
    expect(result).not.toHaveProperty('readings')
  })
})
