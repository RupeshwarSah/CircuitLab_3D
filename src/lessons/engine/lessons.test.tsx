// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { board } from '../../board'
import { measure } from '../../sim/meter'
import { buildNetlist } from '../../sim/topology'
import { experiments } from '../content'
import type { ExperimentContext, ExperimentProgress } from '../contracts'
import { ExperimentPicker, initialProgress, isProgressValid, LessonPanel } from './index'

afterEach(cleanup)

const experiment = experiments.find(lesson => lesson.id === 'continuity')!
const initial = initialProgress(experiment)
const button = (name: string) => screen.getByRole('button', { name })

function read(black: string | null, bridged = false): ExperimentContext {
  const document = {
    ...experiment.starter,
    wires: bridged ? [{ id: 'w1', start: 'E28', end: 'F28', color: '#000000', bends: [] }] : [],
  }
  const netlist = buildNetlist(document, board)
  // Bare strips and ideal wires have no branches to solve.
  const simulation = { solveId: bridged ? 2 : 1, circuits: [] }
  const measurement = measure(netlist, simulation, {
    mode: 'resistance', connection: 'probes', red: 'A28', black,
  })
  return { document, netlist, simulation, measurement }
}

function panel(progress = initial, context = read(null)) {
  const props = {
    experiment, progress, context,
    onProgress: vi.fn<(next: ExperimentProgress) => void>(),
    onExit: vi.fn(), onReset: vi.fn(),
  }
  const view = render(<LessonPanel {...props} />)
  return {
    ...props,
    update: (context: ExperimentContext, progress = initial) =>
      view.rerender(<LessonPanel {...props} context={context} progress={progress} />),
  }
}

test('the picker offers every starter and supports dismissal', () => {
  // jsdom has a dialog element but does not implement the modal methods.
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  const onStart = vi.fn()
  const onClose = vi.fn()
  render(<ExperimentPicker onStart={onStart} onClose={onClose} />)
  const dialog = screen.getByRole('dialog', { name: 'Guided experiments' })
  for (const lesson of experiments) {
    fireEvent.click(button(lesson.title))
    expect(onStart).toHaveBeenLastCalledWith(lesson)
  }
  expect(onClose).not.toHaveBeenCalled()
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  fireEvent.click(button('Close experiments'))
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('hints reveal progressively and a live pass waits for manual advancement', () => {
  const lesson = panel()
  expect(button('Next step')).toBeDisabled()
  fireEvent.click(button('Show hint'))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  fireEvent.click(button('Next hint'))
  expect(screen.getAllByRole('listitem')).toHaveLength(2)

  const fresh = read('E28')
  lesson.update({ ...fresh, simulation: { solveId: 2, circuits: [] } })
  expect(button('Next step')).toBeDisabled()
  expect(screen.getByRole('status')).toHaveTextContent('fresh reading')
  lesson.update(fresh)
  expect(button('Next step')).toBeEnabled()
  expect(lesson.onProgress).not.toHaveBeenCalled()
  fireEvent.click(button('Next step'))
  const saved = lesson.onProgress.mock.calls[0]![0]
  expect(saved).toEqual({ ...initial, completedStepIds: ['strip'], activeStepId: 'trench' })
  lesson.update(fresh, saved)
  expect(screen.getByText('Step 2 of 3')).toBeVisible()
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  expect(button('Next step')).toBeDisabled()
})

test('resume checks the live step, invalidates after undo and persists completion', () => {
  const resumed = { ...initial, completedStepIds: ['strip'], activeStepId: 'trench' }
  const lesson = panel(resumed, read('J28'))
  fireEvent.click(button('Next step'))
  const bridge = lesson.onProgress.mock.calls[0]![0]
  expect(bridge.activeStepId).toBe('bridge')
  lesson.update(read('J28', true), bridge)
  expect(button('Finish experiment')).toBeEnabled()
  lesson.update(read('J28'), bridge)
  expect(button('Finish experiment')).toBeDisabled()
  lesson.update(read('J28', true), bridge)
  fireEvent.click(button('Finish experiment'))
  const completed = lesson.onProgress.mock.calls[1]![0]
  expect(completed).toEqual({
    ...initial, completedStepIds: ['strip', 'trench', 'bridge'], activeStepId: null,
  })
  lesson.update(read(null), completed)
  expect(screen.getByRole('status')).toHaveTextContent('Experiment complete')
  fireEvent.click(button('Reset experiment'))
  fireEvent.click(button('Exit experiment'))
  expect(lesson.onReset).toHaveBeenCalledOnce()
  expect(lesson.onExit).toHaveBeenCalledOnce()
})

test('only matching versions and ordered milestones can resume', () => {
  expect(isProgressValid(experiment, initial)).toBe(true)
  for (const invalid of [
    { experimentId: 'divider' }, { version: 99 }, { activeStepId: null },
    { completedStepIds: ['trench'], activeStepId: 'trench' },
    { completedStepIds: ['strip', 'strip'], activeStepId: 'bridge' },
  ]) {
    expect(isProgressValid(experiment, { ...initial, ...invalid })).toBe(false)
  }
  panel({ ...initial, version: 99 })
  expect(screen.getByRole('alert')).toHaveTextContent('Reset to start again')
  expect(screen.queryByRole('button', { name: 'Next step' })).not.toBeInTheDocument()
})
