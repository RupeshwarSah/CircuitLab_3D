import { test, expect } from 'vitest'
import { createLab, holes, pinFor } from './state'
import { board } from '../board'
import { parseDocument } from '../model'
import { defaults } from '../registry'

const device = {
  kind: 'device',
  model: 'potentiometer',
  params: defaults('potentiometer'),
  id: 'P1',
  rotationDeg: 0,
  labels: { w: 'Tap' },
  pins: { w: 'A10', b: 'A11', a: 'A9' },
} as const
function parse(part: unknown) {
  return parseDocument({ boardLayoutId: board.id, schemaVersion: 1, components: [part], wires: [] }, board)
}
test('a reordered imported trimmer retains its electrical pin order through rotation and undo', () => {
  const lab = createLab(parse(device))
  expect(holes(device)).toEqual(['A9', 'A10', 'A11'])
  expect(pinFor(device, 'A10').pin).toBe('w')
  lab.choose('A10')
  lab.rotate()
  expect(lab.store.getState().history.document.components[0]).toMatchObject({
    pins: { a: 'A9', w: 'B9', b: 'C9' },
    labels: { w: 'Tap' },
  })
  lab.undo()
  expect(lab.store.getState().history.document.components[0]).toEqual(device)
})
test.each([
  { asset: 'capacitor' },
  { labels: { vcc: 'rail' } },
  { params: { ...device.params, position: 1.2 } },
  { params: { ...device.params, code: 1 } },
  { pins: { a: 'A9', b: 'A11' } },
  { asset: 'https://example.invalid/mesh.glb' },
])('invalid custom data rejected on project import (%j)', (invalid) => {
  expect(() => parse({ ...device, ...invalid })).toThrow()
})
