import 'fake-indexeddb/auto'
import { assert, expect, test } from 'vitest'
import { board } from '../../src/board'
import { demo } from '../../src/demo'
import { branchCurrent, diagnostics } from '../../src/lab/analysis'
import { createLab, type Lab } from '../../src/lab/state'
import { validateDocument } from '../../src/model'
import { openProject, saveProject } from '../../src/storage/database'
import { battery, circuit, divider, near, resistor } from './fixtures'

function checkMeter(lab: Lab, expected: number | 'incomplete' | 'invalid') {
  const { history, analysis } = lab.store.getState()
  const { measurement, simulation, meter } = analysis
  expect(analysis.document).toBe(history.document)
  expect(measurement).toMatchObject({ meter, solveId: simulation.solveId })
  if (typeof expected === 'number') {
    assert(measurement?.status === 'reading', JSON.stringify(measurement))
    near(measurement.value, expected)
  } else {
    expect(measurement?.status).toBe(expected)
    expect(measurement).not.toHaveProperty('value')
  }
  return simulation.solveId
}

test('the editable demo powers two branches through one switch and a split return rail', () => {
  const lab = createLab()
  const current = (id: string) => branchCurrent(lab.store.getState().analysis.simulation, id)
  expect(validateDocument(demo, board)).toBeNull()
  const first = 3 / (330 + 10)
  const second = 3 / (220 + 10)
  const ledVolts = 2 + 10 * second
  checkMeter(lab, ledVolts)
  near(current('D1'), first)
  near(current('D2'), second)
  near(current('V1'), -(first + second))
  lab.choose('C12', 'S1')
  near(current('D1'), 0)
  near(current('D2'), 0)
  checkMeter(lab, 0)
  lab.undo()
  checkMeter(lab, ledVolts)
  lab.choose('bottom.minus.24')
  lab.remove()
  near(current('D1'), first)
  near(current('D2'), 0)
  lab.undo()
  checkMeter(lab, ledVolts)
  expect(lab.store.getState().history.document).toEqual(demo)
})

test('build, open, undo, save and reload a divider using the actual lab commands', async () => {
  const lab = createLab(circuit([]))
  const state = lab.store.getState
  lab.pick('battery')
  lab.choose('A1')
  lab.choose('A11')
  lab.pick('resistor')
  lab.choose('B1')
  lab.pick('resistor')
  lab.choose('C5')
  lab.pick('wire')
  lab.choose('D9')
  lab.choose('D11')
  lab.startProbe('red')
  lab.choose('E5')
  lab.choose('E11')
  const closed = checkMeter(lab, 2.5)
  near(branchCurrent(state().analysis.simulation, 'R1'), 0.0025)
  const original = state().history.document
  lab.choose('D9')
  lab.remove()
  const opened = checkMeter(lab, 5)
  expect(opened).toBeGreaterThan(closed)
  near(branchCurrent(state().analysis.simulation, 'R1'), 0)
  lab.undo()
  expect(checkMeter(lab, 2.5)).toBeGreaterThan(opened)
  expect(state().history.document).toEqual(original)

  lab.choose('B1')
  lab.insert()
  const inserted = checkMeter(lab, 0.0025)
  await saveProject({
    schemaVersion: 1, id: 'bench', name: 'Divider', updatedAtIso: '2026-12-26T00:00:00Z',
    document: state().history.document, experiment: null,
  })
  lab.value(3000)
  const edited = checkMeter(lab, 0.00125)
  expect(edited).toBeGreaterThan(inserted)
  const saved = await openProject('bench')
  lab.replace(saved.document, saved.experiment)
  expect(checkMeter(lab, 'incomplete')).toBeGreaterThan(edited)
  expect(state().history).toMatchObject({ document: original, canUndo: false, canRedo: false })
  expect(branchCurrent(state().analysis.simulation, '@meter')).toBeNull()
  near(branchCurrent(state().analysis.simulation, 'R1'), 0.0025)
  lab.startProbe('red')
  lab.choose('E5')
  lab.choose('E11')
  checkMeter(lab, 2.5)
})

test('moving the inserted meter to the opposite pin reverses current, deleting it clears digits', () => {
  const lab = createLab(divider(true))
  const before = lab.store.getState().history
  lab.changeMode('current')
  lab.insert()
  lab.choose('B1')
  const forward = checkMeter(lab, 0.0025)
  lab.insert()
  lab.choose('B5')
  expect(checkMeter(lab, -0.0025)).toBeGreaterThan(forward)
  expect(lab.store.getState().history).toBe(before)
  lab.choose('B5')
  lab.remove()
  checkMeter(lab, 'incomplete')
  lab.undo()
  near(branchCurrent(lab.store.getState().analysis.simulation, 'R1'), 0.0025)
  checkMeter(lab, 'incomplete')
})

test('rejecting an ammeter across supply terminals keeps the live circuit operational', () => {
  const lab = createLab(divider(true))
  const state = lab.store.getState
  lab.startProbe('red')
  lab.choose('E1')
  lab.choose('E11')
  checkMeter(lab, 5)
  lab.changeMode('current')
  checkMeter(lab, 'incomplete')
  lab.startProbe('red')
  lab.choose('E1')
  lab.choose('E11')
  checkMeter(lab, 'invalid')
  expect(diagnostics(state().analysis.simulation)).toEqual([])
  near(branchCurrent(state().analysis.simulation, 'R1'), 0.0025)
  expect(branchCurrent(state().analysis.simulation, '@meter')).toBeNull()
  lab.clearMeter()
  lab.startProbe('red')
  lab.choose('E9')
  lab.choose('E11')
  checkMeter(lab, 'invalid')
  lab.choose('D9', 'S1')
  checkMeter(lab, 0.0025)
  lab.swap()
  checkMeter(lab, -0.0025)
  lab.undo()
  checkMeter(lab, 'invalid')
  lab.redo()
  checkMeter(lab, -0.0025)
})

test('rejected placements, cancellation, wire styling and undo never trigger a new solve', () => {
  const lab = createLab()
  const { analysis, history } = lab.store.getState()
  lab.pick('wire')
  lab.choose('E1')
  lab.choose('C12')
  expect(lab.store.getState().notice?.error).toBe(true)
  lab.cancel()
  expect(lab.store.getState().history).toBe(history)
  lab.choose('A12')
  lab.wireColor('#123456')
  lab.bend()
  lab.choose('A20')
  expect(lab.store.getState().history.document.wires[0]).toMatchObject({
    color: '#123456', bends: [expect.objectContaining({ heightMm: 6 })],
  })
  lab.undo()
  lab.undo()
  expect(lab.store.getState().history.document).toEqual(demo)
  expect(lab.store.getState().analysis.simulation).toBe(analysis.simulation)
  expect(lab.store.getState().analysis.measurement).toEqual(analysis.measurement)
})

test('styling a wire preserves the reason a meter connection was rejected', () => {
  const lab = createLab()
  lab.changeMode('current')
  lab.startProbe('red')
  lab.choose('top.plus.1')
  lab.choose('top.minus.1')
  checkMeter(lab, 'invalid')
  const rejected = lab.store.getState().analysis.measurement
  lab.choose('A12')
  lab.wireColor('#123456')
  expect(lab.store.getState().analysis.measurement).toEqual(rejected)
})

test('wiring an actual supply short blanks readings and undo restores them', () => {
  const lab = createLab()
  const solution = () => lab.store.getState().analysis.simulation
  const expected = 2 + 10 * 3 / 230
  checkMeter(lab, expected)
  lab.pick('wire')
  lab.choose('top.plus.1')
  lab.choose('top.minus.1')
  const failed = checkMeter(lab, 'invalid')
  expect(branchCurrent(solution(), 'D2')).toBeNull()
  expect(diagnostics(solution())).toContainEqual(expect.objectContaining({
    severity: 'error', code: 'source-short', componentIds: ['V1'],
  }))
  lab.undo()
  expect(checkMeter(lab, expected)).toBeGreaterThan(failed)
  expect(diagnostics(solution())).toEqual([])
})

test('imported IDs matching inherited object properties still resolve on the correct island', () => {
  const lab = createLab(circuit([
    battery('V1', 'A1', 'A5', 5), resistor('R1', 'B1', 'B5'),
    battery('V2', 'F1', 'F5', 9), resistor('constructor', 'G1', 'G5', 3000),
  ]))
  const { simulation } = lab.store.getState().analysis
  near(branchCurrent(simulation, 'constructor'), 0.003)
  expect(branchCurrent(simulation, 'toString')).toBeNull()
})
