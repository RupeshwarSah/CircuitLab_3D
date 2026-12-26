import { describe, expect, it } from 'vitest'
import { board } from '../board'
import type { CircuitDocument, Component, Wire } from '../model/circuit'
import { solveLinear } from '../sim/linear'
import { buildNetlist } from '../sim/topology'
import { applyEdit, commit, createHistory, redo, undo } from './index'
import type { EditorCommand, History } from './index'

const resistor = {
  kind: 'resistor', id: 'R1', rotationDeg: 0, pins: { a: 'A1', b: 'A5' }, resistanceOhms: 1000,
} as const
const battery = {
  kind: 'battery', id: 'B1', rotationDeg: 0, pins: { positive: 'C1', negative: 'C5' }, voltageVolts: 5,
} as const
const led = {
  kind: 'led', id: 'LED1', rotationDeg: 0, pins: { anode: 'D11', cathode: 'D12' }, forwardVoltageVolts: 2,
} as const
const toggle = {
  kind: 'switch', id: 'S1', rotationDeg: 0, pins: { a: 'C9', b: 'C11' }, closed: false,
} as const
const wire: Wire = { id: 'W1', start: 'B1', end: 'B2', color: '#00cc44', bends: [] }
const circuit: CircuitDocument = {
  schemaVersion: 1, boardLayoutId: board.id, components: [resistor, battery, led, toggle], wires: [wire],
}

function edit(history: History, command: EditorCommand) {
  const result = applyEdit(history.document, board, command)
  if (result.status === 'rejected') throw new Error(result.reason)
  return commit(history, result)
}

describe('editor commands', () => {
  it('adds and removes both item types without mutating old snapshots', () => {
    const initial = createHistory({ ...circuit, components: [], wires: [] })
    const placed = edit(initial, { kind: 'putComponent', component: resistor })
    const wired = edit(placed, { kind: 'putWire', wire })
    const unwired = edit(wired, { kind: 'removeWire', id: wire.id })
    const empty = edit(unwired, { kind: 'removeComponent', id: resistor.id })
    expect(initial.document.components).toEqual([])
    expect(wired.document).toEqual({ ...circuit, components: [resistor] })
    expect(unwired.document).toEqual(placed.document)
    expect(empty.document).toEqual(initial.document)
    expect(empty.revision).toBe(4)
  })

  it('updates in place and invalidates readings for each electrical property', () => {
    const updates: Component[] = [
      { ...resistor, resistanceOhms: 2000 },
      { ...battery, voltageVolts: 9 },
      { ...led, rotationDeg: 180, pins: { anode: 'D12', cathode: 'D11' } },
      { ...toggle, closed: true },
    ]
    let state = createHistory(circuit)
    for (const component of updates) state = edit(state, { kind: 'putComponent', component })
    state = edit(state, { kind: 'putWire', wire: { ...wire, end: 'B3' } })
    expect(state.document.components).toEqual(updates)
    expect(state.revision).toBe(updates.length + 1)
  })

  it('detaches committed geometry from reusable tool previews', () => {
    const pins = { a: 'A2', b: 'A6' }
    const bend = { xMm: 25, yMm: 10, heightMm: 4 }
    const placed = edit(createHistory(circuit), {
      kind: 'putComponent', component: { ...resistor, pins },
    })
    const routed = edit(placed, { kind: 'putWire', wire: { ...wire, bends: [bend] } })
    pins.a = 'A3'
    bend.heightMm = 8
    expect(undo(routed).document.components[0]?.pins).toEqual({ a: 'A2', b: 'A6' })
    expect(routed.document.wires[0]?.bends[0]?.heightMm).toBe(4)
  })

  it('rejects invalid, occupied or missing targets without disturbing redo', () => {
    const initial = createHistory(circuit)
    const changed = edit(initial, { kind: 'removeComponent', id: led.id })
    const restored = undo(changed)
    const invalid: EditorCommand[] = [
      { kind: 'putComponent', component: { ...resistor, resistanceOhms: 0 } },
      { kind: 'putComponent', component: { ...resistor, pins: { a: 'A2', b: 'A99' } } },
      { kind: 'putComponent', component: { ...resistor, pins: { a: 'B1', b: 'B5' } } },
      { kind: 'putWire', wire: { ...wire, end: 'D11' } },
      { kind: 'putWire', wire: { ...wire, id: resistor.id, start: 'B4', end: 'B6' } },
      { kind: 'removeWire', id: 'missing' },
      { kind: 'removeComponent', id: 'missing' },
    ]
    for (const command of invalid) {
      expect(applyEdit(restored.document, board, command)).toMatchObject({
        status: 'rejected', reason: expect.stringMatching(/\S/),
      })
    }
    expect(restored.document).toBe(circuit)
    expect(redo(restored).document).toBe(changed.document)
  })
})

describe('history', () => {
  it('restores the 5 V divider readings after opening and undoing the return wire', () => {
    const closed = createHistory({
      ...circuit,
      components: [
        { ...battery, pins: { positive: 'B1', negative: 'B11' } },
        resistor,
        { ...resistor, id: 'R2', pins: { a: 'B5', b: 'B9' } },
      ],
      wires: [{ ...wire, start: 'C9', end: 'C11' }],
    })
    const open = edit(closed, { kind: 'removeWire', id: wire.id })
    const restored = undo(open)
    for (const state of [closed, open, restored, redo(restored)]) {
      const netlist = buildNetlist(state.document, board)
      const result = solveLinear(netlist.circuits[0]!)
      if (result.status !== 'solved') throw new Error('Expected a valid divider')
      const connected = state.document.wires.length > 0
      const midpoint = netlist.netByHole.A5!
      expect(result.readings.voltageVolts[midpoint]).toBeCloseTo(connected ? 2.5 : 5, 9)
      expect(result.readings.branches.R1?.currentAmps).toBeCloseTo(connected ? 0.0025 : 0, 12)
    }
  })

  it('restores geometry without reusing an old electrical revision', () => {
    const initial = createHistory(circuit)
    const moved = edit(initial, {
      kind: 'putComponent', component: { ...resistor, rotationDeg: 90, pins: { a: 'A1', b: 'E1' } },
    })
    const routed = edit(moved, {
      kind: 'putWire', wire: { ...wire, bends: [{ xMm: 20, yMm: 20, heightMm: 4 }] },
    })
    const unroute = undo(routed)
    const unmove = undo(unroute)
    const restored = redo(redo(unmove))
    expect([moved, routed, unroute, unmove, restored].map(h => h.revision)).toEqual([1, 1, 1, 2, 3])
    expect(unroute.document).toBe(moved.document)
    expect(unmove.document).toBe(initial.document)
    expect(restored.document).toBe(routed.document)
    expect(undo(unmove)).toBe(unmove)
    expect(redo(restored)).toBe(restored)
  })

  it('keeps redo across no-ops, drops it on a new edit and resets history on load', () => {
    const restored = undo(edit(createHistory(circuit), { kind: 'removeWire', id: wire.id }))
    expect(restored.canRedo).toBe(true)
    expect(edit(restored, { kind: 'putWire', wire: { ...wire, bends: [] } })).toBe(restored)
    expect(edit(restored, { kind: 'putComponent', component: { ...resistor } })).toBe(restored)
    const painted = edit(restored, { kind: 'putWire', wire: { ...wire, color: '#001122' } })
    expect(painted).toMatchObject({ canUndo: true, canRedo: false, revision: restored.revision })
    const loaded = createHistory(circuit, painted.revision + 1)
    expect(loaded).toMatchObject({ canUndo: false, canRedo: false, revision: 3 })
  })
})
