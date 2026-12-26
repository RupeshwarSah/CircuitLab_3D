// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { deleteDB } from 'idb'
import { board } from '../board'
import { openProject, saveProject, ProjectsDialog, type SaveFile } from './index'

const file: SaveFile = {
  schemaVersion: 1,
  id: 'original',
  name: 'First circuit',
  updatedAtIso: '2026-12-26T11:00:00.000Z',
  document: { schemaVersion: 1, boardLayoutId: board.id, components: [], wires: [] },
  experiment: null,
}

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

function showLibrary() {
  const props = {
    onLoad: vi.fn(), onImport: vi.fn(), onRename: vi.fn(), onDelete: vi.fn(),
    onError: vi.fn(), onClose: vi.fn(),
  }
  render(<ProjectsDialog {...props} />)
  return props
}

const button = (name: string) => screen.getByRole('button', { name })

test('the library opens, renames and asks before deleting a saved project', async () => {
  await saveProject(file)
  const events = showLibrary()
  fireEvent.click(await screen.findByRole('button', { name: 'Open First circuit' }))
  await waitFor(() => expect(events.onLoad).toHaveBeenCalledWith(file))
  fireEvent.click(button('Rename First circuit'))
  const input = screen.getByRole('textbox', { name: 'Project name' })
  fireEvent.change(input, { target: { value: '   ' } })
  expect(button('Rename')).toBeDisabled()
  fireEvent.change(input, { target: { value: 'New name' } })
  fireEvent.click(button('Rename'))
  await waitFor(() => expect(events.onRename).toHaveBeenCalledWith({ ...file, name: 'New name' }))

  fireEvent.click(button('Delete New name'))
  fireEvent.click(button('Cancel'))
  expect(events.onDelete).not.toHaveBeenCalled()
  expect((await openProject(file.id)).name).toBe('New name')
  fireEvent.click(button('Delete New name'))
  fireEvent.click(button('Delete'))
  expect(await screen.findByText('No saved projects yet')).toBeVisible()
  expect(events.onDelete).toHaveBeenCalledWith(file.id)
  fireEvent.click(button('Close projects'))
  expect(events.onClose).toHaveBeenCalledOnce()
})

test('invalid imports leave the active project untouched and allow retry', async () => {
  const events = showLibrary()
  await screen.findByText('No saved projects yet')
  const choose = (json: string) => fireEvent.change(screen.getByLabelText('Import JSON'), {
    target: { files: [{ text: async () => json }] },
  })
  choose('{"schemaVersion": 999}')
  expect(await screen.findByRole('alert')).toHaveTextContent(/version/i)
  expect(events.onImport).not.toHaveBeenCalled()
  expect(events.onLoad).not.toHaveBeenCalled()
  expect(events.onError).toHaveBeenCalledOnce()
  choose(JSON.stringify(file))
  await waitFor(() => expect(events.onImport).toHaveBeenCalledOnce())
  expect(events.onImport).toHaveBeenCalledWith(expect.objectContaining({
    name: file.name, document: file.document, id: expect.not.stringMatching(/^original$/),
  }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a storage failure leaves the import action available', async () => {
  vi.stubGlobal('indexedDB', undefined)
  showLibrary()
  expect(await screen.findByRole('alert')).toHaveTextContent(/Export JSON/)
  expect(button('Import JSON')).toBeEnabled()
})
