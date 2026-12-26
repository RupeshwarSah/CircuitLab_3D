import { expect, test } from 'vitest'
import { createLab } from './state'
import { inspect } from './inspector'
import { diagnostics } from './analysis'

test('inspector does not invent a zero reading for an invalid island', () => {
  const lab = createLab()
  lab.pick('wire')
  lab.choose('top.plus.1')
  lab.choose('top.minus.1')
  lab.pick('select')
  lab.choose('top.plus.2')
  expect(inspect(lab.store.getState())).toMatchObject({ id: 'V1', voltage: null, current: null })
  lab.undo()
  expect(inspect(lab.store.getState())?.voltage).toBe(5)
})

test('LED overload outranks redundant source warnings', () => {
  const lab = createLab()
  lab.edit({
    kind: 'putComponent',
    component: {
      kind: 'battery',
      id: 'V2',
      rotationDeg: 0,
      voltageVolts: 5,
      pins: { positive: 'top.plus.1', negative: 'top.minus.1' },
    },
  })
  lab.choose('B41')
  lab.value(90)
  expect(diagnostics(lab.store.getState().analysis.simulation).map((d) => d.code)).toEqual([
    'led-overload',
    'redundant-source',
  ])
})
