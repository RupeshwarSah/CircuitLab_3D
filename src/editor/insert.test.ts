import { expect, test } from 'vitest'
import type { CircuitDocument } from '../model/circuit'
import { insertCircuit } from './insert'

const base: CircuitDocument = { schemaVersion: 1, boardLayoutId: 'bb830', components: [], wires: [] }
function segment(start: string, end: string): CircuitDocument {
  return {
    ...base,
    wires: [{ start, end, id: 'W', color: '#303030', bends: [{ xMm: 12, yMm: 9, heightMm: 5 }] }],
  }
}

test('a reusable wire can move across rail blocks, retaining bends and independent identities', () => {
  const source = segment('top.plus.1', 'C2')
  const first = insertCircuit(base, source, 6)
  const next = insertCircuit(first, source, 12)
  expect(next.wires.map(({ id, start, end }) => [id, start, end])).toEqual([
    ['M1.W', 'top.plus.6', 'C8'],
    ['M2.W', 'top.plus.11', 'C14'],
  ])
  expect(next.wires[1]?.bends[0]?.xMm).toBeCloseTo(12 + 12 * 2.54)
  expect(source.wires[0]?.bends[0]?.xMm).toBe(12)
  expect(() => insertCircuit(first, source, 6)).toThrow(/occupied/)
})

test('reject a rail split or merge, pitch gap, and off-board copy', () => {
  expect(() => insertCircuit(base, segment('top.plus.21', 'top.plus.25'), 4)).toThrow(/rail/)
  expect(() => insertCircuit(base, segment('top.plus.25', 'top.plus.26'), -4)).toThrow(/rail/)
  expect(() => insertCircuit(base, segment('top.plus.5', 'A1'), 1)).toThrow(/misses/)
  expect(() => insertCircuit(base, segment('C1', 'C61'), 3)).toThrow(/misses/)
})
