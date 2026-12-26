import { describe, expect, it } from 'vitest'
import { board, holeById } from '../board'
import type { CircuitDocument, Component, Wire } from '../contracts'
import { nearestHole, placement, rotateComponent } from './index'
import type { PlacementInput } from './index'

const empty: CircuitDocument = { schemaVersion: 1, boardLayoutId: board.id, components: [], wires: [] }
const resistor = {
  id: 'R1', kind: 'resistor', resistanceOhms: 290, rotationDeg: 180, pins: { a: 'A5', b: 'A1' },
} as const
const battery = {
  id: 'V1', kind: 'battery', voltageVolts: 9, rotationDeg: 90, pins: { positive: 'B1', negative: 'B9' },
} as const
const wire: Wire = {
  id: 'W1', color: '#abcdef', start: 'C1', end: 'C2', bends: [{ xMm: 7, yMm: 9, heightMm: 4 }],
}
const circuit = { ...empty, components: [resistor, battery], wires: [wire] }
const input: PlacementInput = {
  document: empty, id: 'new', tool: 'resistor', color: '#cc300a', hole: 'A1',
  anchor: null, rotation: 0, moving: null,
}

describe('board-local snapping', () => {
  it('picks all 830 socket centers, including split rail segments', () => {
    expect(board.holes).toHaveLength(830)
    for (const hole of board.holes) expect(nearestHole(hole.xMm, hole.yMm)).toBe(hole.id)
  })

  it('includes the 1.2 mm radial boundary and excludes gaps, the trench and off-board points', () => {
    const { xMm, yMm } = holeById.get('A1')!
    expect(nearestHole(xMm + 1.2, yMm)).toBe('A1')
    expect(nearestHole(xMm + 1.21, yMm)).toBeNull()
    expect(nearestHole(xMm + 1, yMm + 1)).toBeNull()
    expect(nearestHole(xMm + board.pitchMm / 2, yMm)).toBeNull()
    expect(nearestHole(xMm, board.heightMm / 2)).toBeNull()
    expect(nearestHole(-1, -1)).toBeNull()
  })
})

describe('mounted parts', () => {
  it('uses the default values and footprints', () => {
    expect(placement(input)).toEqual({
      command: { kind: 'putComponent', component: {
        kind: 'resistor', id: 'new', rotationDeg: 0, resistanceOhms: 1000, pins: { a: 'A1', b: 'A5' },
      } },
      holes: ['A1', 'A5'], error: null,
    })
    expect(placement({ ...input, tool: 'led' })).toMatchObject({
      command: { component: { pins: { anode: 'A1', cathode: 'A2' }, forwardVoltageVolts: 2 } }, error: null,
    })
    expect(placement({ ...input, tool: 'switch', rotation: 90 })).toMatchObject({
      command: { component: { pins: { a: 'A1', b: 'C1' }, closed: true } }, error: null,
    })
  })

  it('rejects board edges and trench gaps but permits parts spanning the trench', () => {
    expect(placement({ ...input, hole: 'A60' })).toMatchObject({
      command: null, holes: ['A60'], error: expect.any(String),
    })
    expect(placement({ ...input, hole: 'E1', tool: 'led', rotation: 90 }).error).toBeTruthy()
    expect(placement({ ...input, hole: 'E1', rotation: 90 })).toMatchObject({
      holes: ['E1', 'G1'], error: null,
    })
  })

  it('retains a rejected preview at the actual occupied socket and leaves existing parts untouched', () => {
    const result = placement({ ...input, document: circuit, hole: 'B5' })
    expect(result).toMatchObject({
      error: expect.stringContaining('B9'), holes: ['B5', 'B9'], command: { kind: 'putComponent' },
    })
    expect(placement({ ...input, document: circuit, id: 'R1', hole: 'J9' }).error).toMatch(/duplicate/i)
    expect(circuit.components).toEqual([resistor, battery])
  })

  it('moves an existing resistor with its orientation, identity and custom value intact', () => {
    const move = { ...input, tool: 'move', moving: resistor, rotation: 180, document: circuit, hole: 'A9' } as const
    expect(placement(move)).toEqual({
      command: { kind: 'putComponent', component: { ...resistor, pins: { a: 'A9', b: 'A5' } } },
      holes: ['A9', 'A5'], error: null,
    })
    expect(placement({ ...move, document: empty }).error).toBeTruthy()
    expect(placement({ ...move, rotation: 90 })).toEqual({
      command: { kind: 'putComponent', component: { ...resistor, rotationDeg: 90, pins: { a: 'A9', b: 'E9' } } },
      holes: ['A9', 'E9'], error: null,
    })
  })

  it('rotates around the anode, wraps after four turns and rechecks occupancy on each turn', () => {
    const led = {
      id: 'D1', kind: 'led', forwardVoltageVolts: 1.9, rotationDeg: 0, pins: { anode: 'C3', cathode: 'C4' },
    } as const
    let part: Component = led
    for (const target of ['D3', 'C2', 'B3', 'C4']) {
      const result = rotateComponent(part, { ...empty, components: [part] })
      expect(result).toMatchObject({ holes: ['C3', target], error: null })
      if (result.command?.kind !== 'putComponent') throw new Error('Missing rotated LED.')
      part = result.command.component
      if (target === 'D3') {
        const blocked = rotateComponent(part, { ...empty, components: [part], wires: [wire] })
        expect(blocked).toMatchObject({ holes: ['C3', 'C2'], error: expect.stringContaining('occupied') })
      }
    }
    expect(part).toEqual(led)
  })
})

describe('two-click placement', () => {
  it.each(['wire', 'battery'] as const)('checks both %s endpoints and defers the edit until click two', tool => {
    const first = { ...input, tool, document: circuit, hole: 'D4' }
    expect(placement(first)).toEqual({ holes: ['D4'], error: null, command: null })
    for (const hole of ['A1', 'C2', 'unknown']) {
      expect(placement({ ...first, hole }).error).toBeTruthy()
      expect(placement({ ...first, anchor: 'D4', hole }).error).toBeTruthy()
    }
    expect(placement({ ...first, anchor: 'D4' }).error).toMatch(/distinct/)
    const result = placement({ ...first, anchor: 'D4', hole: 'D12' })
    expect(result).toMatchObject({ error: null, holes: ['D4', 'D12'] })
    expect(result.command).toEqual(tool === 'wire'
      ? { kind: 'putWire', wire: { id: 'new', color: input.color, start: 'D4', end: 'D12', bends: [] } }
      : { kind: 'putComponent', component: {
        id: 'new', kind: 'battery', pins: { positive: 'D4', negative: 'D12' }, rotationDeg: 0, voltageVolts: 5,
      } })
  })

  it('permits reuse of old endpoints while preserving custom wire and battery settings', () => {
    const move = { ...input, tool: 'move', document: circuit } as const
    expect(placement({ ...move, moving: wire, hole: 'C2' })).toEqual({ holes: ['C2'], command: null, error: null })
    expect(placement({ ...move, moving: wire, anchor: 'C2', hole: 'C3' })).toEqual({
      holes: ['C2', 'C3'], error: null, command: { kind: 'putWire', wire: { ...wire, start: 'C2', end: 'C3' } },
    })
    expect(placement({ ...move, moving: battery, anchor: 'B9', hole: 'B1', rotation: battery.rotationDeg })).toEqual({
      holes: ['B9', 'B1'], error: null,
      command: { kind: 'putComponent', component: { ...battery, pins: { positive: 'B9', negative: 'B1' } } },
    })
    expect(rotateComponent(battery, circuit)).toEqual({
      holes: ['B1', 'B9'], error: null,
      command: { kind: 'putComponent', component: { ...battery, rotationDeg: 180 } },
    })
  })
})
