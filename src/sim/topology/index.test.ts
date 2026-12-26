import { expect, test } from 'vitest'
import { board } from '../../board'
import type { CircuitDocument, Component, Wire } from '../../model/circuit'
import type { Netlist } from '../contracts'
import { buildNetlist } from './index'

function circuit(components: Component[] = [], wires: Wire[] = []): CircuitDocument {
  return { boardLayoutId: board.id, schemaVersion: 1, components, wires }
}

function wire(start: string, end: string): Wire {
  return { id: start + end, start, end, color: '#334455', bends: [] }
}

function branch(netlist: Netlist, id: string) {
  return netlist.circuits.flatMap(island => island.branches).find(entry => entry.id === id)
}

const battery: Component = {
  id: 'V1', kind: 'battery', voltageVolts: 5, rotationDeg: 0, pins: { positive: 'B1', negative: 'C9' },
}
const r1: Component = {
  id: 'R1', kind: 'resistor', resistanceOhms: 1000, rotationDeg: 0, pins: { a: 'A1', b: 'A5' },
}
const r2: Component = { ...r1, id: 'R2', pins: { a: 'B5', b: 'B9' } }
const toggle: Component = {
  id: 'SW', kind: 'switch', closed: true, rotationDeg: 0, pins: { a: 'A9', b: 'A11' },
}
const divider = circuit([r1, r2, battery])

test('an empty board keeps all contact groups available without solving unused strips', () => {
  const { netByHole, circuits } = buildNetlist(circuit(), board)
  expect(Object.keys(netByHole)).toHaveLength(830)
  expect(new Set(Object.values(netByHole)).size).toBe(134)
  expect(netByHole.A1).toBe(netByHole.E1)
  expect(netByHole.A1).not.toBe(netByHole.F1)
  expect(circuits).toEqual([])
})

test('removing the last bridge splits the rail, independent of bends and redundant paths', () => {
  const bridge = wire('top.plus.25', 'top.plus.26')
  const duplicate = wire('top.plus.1', 'top.plus.50')
  const linked = buildNetlist(circuit([], [bridge]), board)
  expect(linked.netByHole['top.plus.1']).toBe(linked.netByHole['top.plus.50'])
  expect(buildNetlist(circuit([], [
    duplicate, { ...bridge, bends: [{ xMm: 0, yMm: 5, heightMm: 1 }] },
  ]), board)).toEqual(linked)
  const split = buildNetlist(circuit(), board)
  expect(split.netByHole['top.plus.1']).not.toBe(split.netByHole['top.plus.50'])
})

test('crossing wires do not join and only a closed switch merges its strips', () => {
  const links = [wire('B9', 'G11'), wire('B11', 'G9')]
  const closed = buildNetlist(circuit([toggle], links), board)
  const open = buildNetlist(circuit([{ ...toggle, closed: false }], links), board)
  expect(closed.netByHole.G11).toBe(closed.netByHole.G9)
  expect(open.netByHole.G11).not.toBe(open.netByHole.G9)
  expect(open.netByHole.A9).toBe(open.netByHole.G11)
  expect(closed.circuits).toEqual([])
})

test('preserves signed branches and independent references despite reordered input', () => {
  const led: Component = {
    id: 'L1', kind: 'led', forwardVoltageVolts: 2, rotationDeg: 180,
    pins: { anode: 'J2', cathode: 'J1' },
  }
  const doc = circuit([...divider.components, led])
  const result = buildNetlist(doc, board)
  expect(result.circuits).toHaveLength(2)
  expect(result.circuits.find(group => group.nets.includes('A1'))).toMatchObject({
    referenceNetId: 'A9', nets: ['A1', 'A5', 'A9'],
  })
  expect(branch(result, 'R1')).toMatchObject({ from: 'A1', to: 'A5', resistanceOhms: 1000 })
  expect(branch(result, 'R2')).toMatchObject({ from: 'A5', to: 'A9', resistanceOhms: 1000 })
  expect(branch(result, 'V1')).toMatchObject({ from: 'A1', to: 'A9', voltageVolts: 5 })
  expect(branch(result, 'L1')).toMatchObject({ from: 'F2', to: 'F1', forwardVoltageVolts: 2 })
  expect(buildNetlist(circuit([...doc.components].reverse()), {
    ...board, holes: [...board.holes].reverse(),
  })).toEqual(result)
})

test('a shorted battery remains in the netlist for source diagnostics', () => {
  const short = buildNetlist(circuit([battery], [wire('A1', 'A9')]), board)
  expect(branch(short, 'V1')).toMatchObject({ from: 'A1', to: 'A1' })
})

test('multiple batteries share a stable reference regardless of insertion order', () => {
  const other: Component = {
    ...battery, id: 'V2', pins: { positive: 'C1', negative: 'B2' },
  }
  const result = buildNetlist(circuit([other, battery]), board)
  expect(result.circuits).toHaveLength(1)
  expect(result.circuits[0]?.referenceNetId).toBe('A9')
  expect(result).toEqual(buildNetlist(circuit([battery, other]), board))
})

test('manual probes are oriented red to black and keep bypasses for fault detection', () => {
  const probes = { connection: 'probes', red: 'E9', black: 'E1' } as const
  const source = buildNetlist(divider, board, probes)
  expect(branch(source, '@meter')).toMatchObject({ from: 'A9', to: 'A1', voltageVolts: 0 })
  const bypass = buildNetlist(divider, board, { ...probes, black: 'D9' })
  expect(branch(bypass, '@meter')).toMatchObject({ from: 'A9', to: 'A9' })
  expect(buildNetlist(divider, board, { ...probes, black: 'missing' })).toEqual(buildNetlist(divider, board))
})

test('guided insertion splits only the target pin, never the other contacts or document', () => {
  const original = buildNetlist(divider, board)
  const connection = { connection: 'insertion', pin: { componentId: 'R2', pin: 'a' } } as const
  const measured = buildNetlist(divider, board, connection)
  expect(branch(measured, 'R1')?.to).toBe('A5')
  expect(branch(measured, 'R2')?.from).toBe('@pin')
  expect(branch(measured, '@meter')).toMatchObject({ from: 'A5', to: '@pin', voltageVolts: 0 })
  expect(measured.netByHole).toEqual(original.netByHole)
  expect(buildNetlist(divider, board)).toEqual(original)
  for (const pin of [{ componentId: 'deleted', pin: 'a' }, { componentId: 'R2', pin: 'cathode' }] as const) {
    expect(buildNetlist(divider, board, { ...connection, pin })).toEqual(original)
  }
})

test('meter inserted into a switch follows the opposite pin only while closed', () => {
  const connection = { connection: 'insertion', pin: { componentId: 'SW', pin: 'b' } } as const
  for (const closed of [true, false]) {
    const measured = buildNetlist(circuit([{ ...toggle, closed }]), board, connection)
    const meter = branch(measured, '@meter')
    expect(measured.netByHole.A9).toBe('A9')
    expect(meter?.from).toBe(measured.netByHole.A11)
    expect(meter?.to === measured.netByHole.A9).toBe(closed)
    expect(meter?.from).not.toBe(meter?.to)
  }
})
