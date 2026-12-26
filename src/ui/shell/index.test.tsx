// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Shell, type ShellProps } from './index'

afterEach(cleanup)

function props() {
  return {
    projectName: 'Voltage divider',
    saveStatus: 'Saved locally',
    status: '2.5 V at A1',
    children: <div>Board</div>,
    left: 'Place parts',
    right: 'Take measurements',
    canUndo: false,
    canRedo: true,
    onProject: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onExperiments: vi.fn(),
    onSave: vi.fn(),
    onHelp: vi.fn(),
  } satisfies ShellProps
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

test('header exposes project, history and lab actions, and reports live faults', () => {
  const controls = props()
  const { rerender } = render(<Shell {...controls} />)
  expect(screen.getByRole('heading', { level: 1, name: 'CircuitLab 3D' })).toBeVisible()
  expect(button('Projects')).toHaveAccessibleDescription('Voltage divider Saved locally')
  for (const name of ['Projects', 'Undo', 'Redo', 'Experiments', 'Save', 'Help']) {
    fireEvent.click(button(name))
  }
  expect(controls.onUndo).not.toHaveBeenCalled()
  for (const action of [controls.onProject, controls.onRedo, controls.onExperiments, controls.onSave, controls.onHelp]) {
    expect(action).toHaveBeenCalledOnce()
  }
  expect(screen.getByRole('status')).toHaveTextContent('2.5 V at A1')
  rerender(<Shell {...controls} canUndo simulationStatus="error" status="Shorted source" />)
  fireEvent.click(button('Undo'))
  expect(controls.onUndo).toHaveBeenCalledOnce()
  expect(screen.getByRole('status')).toHaveTextContent('DC fault')
  expect(screen.getByRole('status')).toHaveTextContent('Shorted source')
  expect(screen.getByRole('status')).not.toHaveTextContent('2.5 V at A1')
})

test('compact drawers are exclusive and only a fresh selection reveals the inspector again', () => {
  const controls = props()
  const { rerender } = render(<Shell {...controls} />)
  const parts = button('Parts')
  const instruments = button('Instruments and inspector')
  expect(instruments).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(parts)
  const panel = screen.getByRole('complementary', { name: 'Parts' })
  expect(panel).toHaveFocus()
  expect(parts).toHaveAttribute('aria-expanded', 'true')
  fireEvent.keyDown(panel, { key: 'Escape' })
  expect(parts).toHaveFocus()
  expect(parts).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(parts)
  rerender(<Shell {...controls} revealRight={1} />)
  expect(parts).toHaveAttribute('aria-expanded', 'false')
  expect(instruments).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(instruments)
  rerender(<Shell {...controls} revealRight={1} status="Ready" />)
  expect(instruments).toHaveAttribute('aria-expanded', 'false')
  rerender(<Shell {...controls} revealRight={2} />)
  expect(instruments).toHaveAttribute('aria-expanded', 'true')
})
