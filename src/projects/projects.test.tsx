// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { useState } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { deleteDB } from 'idb'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { demo } from '../demo'
import type { ExperimentProgress } from '../contracts'
import { experiments } from '../lessons/content'
import { getDraft, getParked, importProject, listProjects, openProject, saveDraft } from '../storage'
import * as database from '../storage/database'
import { useProjects } from './index'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await deleteDB('circuitlab-3d')
})

const divider = experiments.find(item => item.id === 'divider')!

function Harness() {
  const [document, setDocument] = useState(demo)
  const [progress, setProgress] = useState<ExperimentProgress | null>(null)
  const [error, setError] = useState('')
  const projects = useProjects({
    document, progress, onError: setError, onNotice: () => {},
    onLoad: file => { setDocument(file.document); setProgress(file.experiment) },
  })
  return (
    <>
      <button onClick={projects.onProject}>Projects</button>
      <button onClick={projects.onSave}>Save</button>
      <button onClick={() => setDocument({ ...document, wires: [] })}>Unwire</button>
      <button onClick={() => setDocument(demo)}>Undo</button>
      <button onClick={() => projects.startExperiment(divider)}>Start lesson</button>
      <button onClick={() => projects.exitExperiment()}>Exit lesson</button>
      <button onClick={() => progress && setProgress({
        ...progress, completedStepIds: ['supply'], activeStepId: 'midpoint',
      })}>Advance</button>
      <span>{document.components.length} parts</span>
      <span>{projects.projectName}</span>
      <span>{projects.saveStatus}</span>
      <span>{progress?.activeStepId ?? 'free'}</span>
      {error && <div role="alert">{error}</div>}
      {projects.dialogs}
    </>
  )
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function saveAs(name: string) {
  click('Projects')
  click('Save as')
  fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), { target: { value: name } })
  click('Save project')
}

function deferSave() {
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  const save = database.saveProject
  vi.spyOn(database, 'saveProject').mockImplementationOnce(async file => {
    await pending
    await save(file)
  })
  click('Save')
  expect(screen.getByText('Saving…')).toBeVisible()
  return release
}

test('pending saves cannot transfer a project ID across either lesson boundary', async () => {
  render(<Harness />)
  saveAs('My build')
  await screen.findByText('Saved')
  click('Unwire')
  const finishBuild = deferSave()
  click('Start lesson')
  finishBuild()
  await waitFor(() => expect(screen.queryByText('Saving…')).toBeNull())
  expect(screen.getByText('free')).toBeVisible()
  expect(screen.getByText('My build')).toBeVisible()

  click('Start lesson')
  click('Save')
  fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), { target: { value: 'My lesson' } })
  click('Save project')
  await screen.findByText('Saved')
  click('Advance')
  const finishLesson = deferSave()
  click('Exit lesson')
  finishLesson()
  await screen.findByText('Saved')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('midpoint')).toBeVisible()

  click('Exit lesson')
  expect(screen.getByText('My build')).toBeVisible()
  click('Save')
  await screen.findByText('Saved')
  const saved = await listProjects()
  expect(saved).toHaveLength(2)
  const build = await openProject(saved.find(item => item.name === 'My build')!.id)
  const lesson = await openProject(saved.find(item => item.name === 'My lesson')!.id)
  expect(build.document).toEqual({ ...demo, wires: [] })
  expect(build.experiment).toBeNull()
  expect(lesson.document).toEqual(divider.starter)
  expect(lesson.experiment?.activeStepId).toBe('midpoint')
})

test('a late save persists only its snapshot and leaves newer edits dirty', async () => {
  render(<Harness />)
  saveAs('My build')
  await screen.findByText('Saved')
  click('Unwire')
  const finish = deferSave()
  click('Undo')
  finish()
  expect(await screen.findByText('Unsaved')).toBeVisible()
  const saved = await openProject((await listProjects())[0]!.id)
  expect(saved.document.wires).toEqual([])
  await screen.findByText('Draft saved')
  expect((await getDraft())?.document).toEqual(demo)
})

test('a late JSON read cannot replace a new circuit after leaving the menu', async () => {
  render(<Harness />)
  let finish!: (json: string) => void
  const pending = new Promise<string>(resolve => { finish = resolve })
  click('Projects')
  fireEvent.change(screen.getByLabelText('Import JSON'), {
    target: { files: [{ text: () => pending }] },
  })
  click('New circuit')
  await act(async () => finish(JSON.stringify({
    schemaVersion: 1, id: 'import', name: 'Old import', updatedAtIso: new Date().toISOString(),
    document: demo, experiment: null,
  })))
  expect(screen.getByText('Untitled circuit')).toBeVisible()
  expect(screen.getByText('0 parts')).toBeVisible()
})

test('save as creates distinct projects and save updates the active one', async () => {
  render(<Harness />)
  saveAs('Original')
  expect(await screen.findByText('Saved')).toBeVisible()
  saveAs('Copy')
  expect(await screen.findByText('Copy')).toBeVisible()
  click('Unwire')
  click('Save')
  expect(await screen.findByText('Saved')).toBeVisible()
  const saved = await listProjects()
  expect(saved).toHaveLength(2)
  const original = await openProject(saved.find(item => item.name === 'Original')!.id)
  const copy = await openProject(saved.find(item => item.name === 'Copy')!.id)
  expect(original.document).toEqual(demo)
  expect(copy.document.wires).toEqual([])
  expect(await getDraft()).toBeNull()
})

test('menu supports keyboard navigation and local HTTP previews without randomUUID', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  render(<Harness />)
  click('Projects')
  const first = screen.getByRole('button', { name: 'New circuit' })
  fireEvent.keyDown(first, { key: 'ArrowUp' })
  expect(screen.getByRole('button', { name: 'Load demo' })).toHaveFocus()
  click('Save as')
  expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveFocus()
  click('Save project')
  expect(await screen.findByText('Saved')).toBeVisible()
  const saved = await openProject((await listProjects())[0]!.id)
  expect(saved.name).toBe('LED starter')
  expect(importProject(JSON.stringify(saved)).id).not.toBe(saved.id)
})

test('discarding a recovery draft keeps the initial starter circuit', async () => {
  await saveDraft({
    schemaVersion: 1, name: 'Unsaved design', id: 'unsaved', updatedAtIso: new Date().toISOString(),
    document: { ...demo, components: [], wires: [] }, experiment: null,
  })
  render(<Harness />)
  fireEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
  await waitFor(async () => expect(await getDraft()).toBeNull())
  expect(screen.getByText('LED starter')).toBeVisible()
  expect(screen.getByText(`${demo.components.length} parts`)).toBeVisible()
})

test('cancelling a destructive transition keeps the workspace, discarding clears the draft', async () => {
  render(<Harness />)
  click('Unwire')
  expect(await screen.findByText('Draft saved')).toBeVisible()
  click('Projects')
  click('New circuit')
  click('Cancel')
  expect(screen.getByText('Draft saved')).toBeVisible()
  click('Projects')
  click('New circuit')
  click('Discard changes')
  expect(screen.getByText('0 parts')).toBeVisible()
  await waitFor(async () => expect(await getDraft()).toBeNull())
  click('Projects')
  click('Load demo')
  expect(screen.getByText('LED starter')).toBeVisible()
  expect(screen.getByText(`${demo.components.length} parts`)).toBeVisible()
})

test('undoing to the clean document removes the recovery prompt across reloads', async () => {
  const view = render(<Harness />)
  click('Unwire')
  await screen.findByText('Draft saved')
  click('Undo')
  await waitFor(async () => expect(await getDraft()).toBeNull())
  view.unmount()
  render(<Harness />)
  expect(screen.getByText('Local project')).toBeVisible()
})

test('lesson recovery and exit keep the unsaved free build separate', async () => {
  const view = render(<Harness />)
  click('Unwire')
  click('Start lesson')
  click('Advance')
  expect(await screen.findByText('Draft saved')).toBeVisible()
  expect((await getDraft())?.experiment?.activeStepId).toBe('midpoint')
  expect((await getParked())?.document).toEqual({ ...demo, wires: [] })
  view.unmount()
  render(<Harness />)
  fireEvent.click(await screen.findByRole('button', { name: 'Resume draft' }))
  expect(screen.getByText('midpoint')).toBeVisible()
  click('Exit lesson')
  click('Discard changes')
  expect(screen.getByText('free')).toBeVisible()
  await waitFor(async () => expect(await getParked()).toBeNull())
  expect((await getDraft())?.document).toEqual({ ...demo, wires: [] })
})

test('unavailable storage preserves active changes and offers JSON export', async () => {
  vi.stubGlobal('indexedDB', undefined)
  render(<Harness />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Export JSON')
  click('Unwire')
  saveAs('Unavailable')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByText('Unsaved')).toBeVisible()
  expect(screen.getByText('LED starter')).toBeVisible()
  click('Projects')
  expect(screen.getByRole('button', { name: 'Export JSON' })).toBeEnabled()
})
