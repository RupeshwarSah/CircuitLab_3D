import { describe, expect, it } from 'vitest'
import { board } from '../../board'
import { validateDocument } from '../../model'
import type { CircuitDocument, Wire } from '../../model/circuit'
import { solveCircuit } from '../../sim/led'
import { measure, seriesConnection } from '../../sim/meter'
import type { MeterState } from '../../sim/meter/contracts'
import { buildNetlist } from '../../sim/topology'
import type { ExperimentContext } from '../contracts'
import { experiments } from './index'

function lesson(id: string) {
  const experiment = experiments.find(e => e.id === id)!
  return {
    starter: experiment.starter,
    check: (step: string, state: ExperimentContext) =>
      experiment.steps.find(s => s.id === step)!.check(state).complete,
  }
}

function state(document: CircuitDocument, meter: MeterState | null = null): ExperimentContext {
  expect(validateDocument(document, board)).toBeNull()
  const netlist = buildNetlist(document, board, seriesConnection(meter))
  const simulation = solveCircuit(netlist, 42)
  return { document, netlist, simulation, measurement: meter && measure(netlist, simulation, meter) }
}

function probes(mode: MeterState['mode'], red: string, black: string): MeterState {
  return { mode, connection: 'probes', red, black }
}

const inserted: MeterState = {
  mode: 'current', connection: 'insertion', pin: { componentId: 'R1', pin: 'a' },
}
const bridge: Wire = { id: 'W1', start: 'E28', end: 'F28', color: '#088888', bends: [] }

describe('guided experiment content', () => {
  it('ships five valid starters with ordered objectives, progressive hints and no pre-completed step', () => {
    expect(experiments.map(e => e.id)).toEqual(['continuity', 'resistance', 'divider', 'switch', 'led'])
    for (const { starter, steps } of experiments) {
      expect(new Set(steps.map(s => s.id)).size).toBe(steps.length)
      const initial = state(starter)
      for (const step of steps) {
        expect(step.hints.length).toBeGreaterThanOrEqual(2)
        expect(step.check(initial).complete).toBe(false)
      }
    }
  })

  it('checks a physical strip, the trench and a newly bridged pair of strips', () => {
    const { check, starter } = lesson('continuity')
    const same = probes('resistance', 'A28', 'E28')
    const across = probes('resistance', 'A28', 'J28')
    const linked = { ...starter, wires: [bridge] }
    expect(check('strip', state(starter, same))).toBe(true)
    expect(check('strip', state(starter, probes('resistance', 'A28', 'A28')))).toBe(false)
    expect(check('trench', state(starter, across))).toBe(true)
    expect(check('trench', state(starter, probes('resistance', 'A28', 'A29')))).toBe(false)
    expect(check('bridge', state(starter, across))).toBe(false)
    expect(check('bridge', state(linked, same))).toBe(false)
    expect(check('bridge', state(linked, across))).toBe(true)
    expect(check('strip', state(linked, across))).toBe(false)
    expect(check('strip', state(linked, probes('resistance', 'J10', 'F10')))).toBe(true)
  })

  it('requires two real resistors, in series and then parallel', () => {
    const { starter, check } = lesson('resistance')
    const [first, second] = starter.components
    if (first?.kind !== 'resistor' || second?.kind !== 'resistor') throw Error('Missing resistor')
    const outer = probes('resistance', 'A28', 'A36')
    const inner = probes('resistance', 'A28', 'A32')
    const parallel = { ...starter, components: [first, { ...second, pins: { a: 'D28', b: 'D32' } }] }
    expect(check('series', state(starter, outer))).toBe(true)
    expect(check('parallel', state(parallel, inner))).toBe(true)
    for (const [step, resistanceOhms] of [['series', 2000], ['parallel', 500]] as const) {
      const shortcut = { ...starter, components: [{ ...first, resistanceOhms }] }
      expect(check(step, state(shortcut, inner))).toBe(false)
    }
  })

  it('requires a fresh midpoint reading referenced to battery negative', () => {
    const { starter, check } = lesson('divider')
    const supply = state(starter, probes('voltage', 'E28', 'E36'))
    const midpoint = state(starter, probes('voltage', 'E32', 'E36'))
    expect(check('supply', supply)).toBe(true)
    expect(check('midpoint', midpoint)).toBe(true)
    expect(check('midpoint', state(starter, probes('voltage', 'E28', 'E32')))).toBe(false)
    expect(check('midpoint', state(starter, probes('voltage', 'E36', 'E32')))).toBe(false)
    expect(check('midpoint', state(starter, probes('resistance', 'E32', 'E36')))).toBe(false)
    expect(check('midpoint', { ...midpoint, simulation: { ...midpoint.simulation, solveId: 43 } })).toBe(false)
    const moved = { ...starter, components: starter.components.map((c, i) => {
      if (c.kind === 'resistor') {
        return { ...c, id: 'other' + i, pins: i === 1 ? { a: 'G2', b: 'G6' } : { a: 'I6', b: 'I10' } }
      }
      return c.kind === 'battery' ? { ...c, pins: { positive: 'F2', negative: 'F10' } } : c
    }) }
    expect(check('midpoint', state(moved, probes('voltage', 'J6', 'J10')))).toBe(true)
  })

  it('accepts guided and manual series measurement, and rejects unrelated zero readings', () => {
    const { starter, check } = lesson('switch')
    const open = { ...starter, components: starter.components.map(c =>
      c.kind === 'switch' ? { ...c, closed: false } : c) }
    expect(check('closed', state(starter, inserted))).toBe(true)
    expect(check('open', state(open, inserted))).toBe(true)
    expect(check('open', state(open, probes('current', 'F1', 'F2')))).toBe(false)
    const gap = { ...starter, components: starter.components.map(c =>
      c.kind === 'battery' ? { ...c, pins: { positive: 'A24', negative: 'A34' } } : c) }
    expect(check('closed', state(gap, probes('current', 'C24', 'C28')))).toBe(true)
    const bypassed = { ...starter, wires: [{ ...bridge, start: 'E32', end: 'E34' }] }
    expect(check('closed', state(bypassed, inserted))).toBe(false)
  })

  it('requires a correctly oriented LED and a separate, positive current measurement', () => {
    const { starter, check } = lesson('led')
    const fixed = { ...starter, components: starter.components.map(c => c.kind === 'led'
      ? { ...c, rotationDeg: 0 as const, pins: { anode: 'D32', cathode: 'D33' } } : c) }
    expect(check('polarity', state(starter))).toBe(false)
    expect(check('polarity', state(fixed))).toBe(true)
    expect(check('current', state(fixed))).toBe(false)
    expect(check('current', state(starter, inserted))).toBe(false)
    expect(check('current', state(fixed, inserted))).toBe(true)
  })
})
