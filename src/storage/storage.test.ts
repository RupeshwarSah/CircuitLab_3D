import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import { afterEach, expect, test, vi } from 'vitest'
import { board } from '../board'
import { experiments } from '../lessons/content'
import { solveCircuit } from '../sim/led'
import { buildNetlist } from '../sim/topology'
import type { SaveFile } from './contracts'
import {
  deleteProject, discardDraft, discardParked, getDraft, getParked, listProjects, openProject,
  renameProject, saveDraft, saveParked, saveProject,
} from './database'
import { importProject, parseSaveFile } from './files'

const divider = experiments.find(item => item.id === 'divider')!
const file: SaveFile = {
  schemaVersion: 1,
  id: 'my-divider',
  name: 'Divider',
  updatedAtIso: '2026-12-26T10:00:00.000Z',
  document: divider.starter,
  experiment: {
    experimentId: divider.id, version: divider.version,
    completedStepIds: ['supply'], activeStepId: 'midpoint',
  },
}
const later = { ...file, updatedAtIso: '2026-12-26T11:00:00.000Z' }

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await deleteDB('circuitlab-3d')
})

test('named saves and JSON preserve the divider, progress and recomputed measurements', async () => {
  const imported = importProject(JSON.stringify(file))
  expect(imported.id).not.toBe(file.id)
  expect(imported.document).toEqual(file.document)
  expect(imported.experiment).toEqual(file.experiment)
  await saveProject(imported)
  const restored = await openProject(imported.id)
  expect(restored).toEqual(imported)
  const netlist = buildNetlist(restored.document, board)
  const readings = solveCircuit(netlist, 2).circuits[0]?.readings
  expect(readings?.voltageVolts[netlist.netByHole.E32!]).toBeCloseTo(2.5, 9)
  expect(readings?.branches.R1?.currentAmps).toBeCloseTo(0.0025, 12)
})

test('orientations, LED polarity, wire bends, switch state and component values round-trip', async () => {
  const custom: SaveFile = {
    ...file, experiment: null,
    document: {
      ...file.document,
      components: [
        ...file.document.components,
        { kind: 'switch', id: 'S1', pins: { a: 'A10', b: 'C10' }, rotationDeg: 90, closed: true },
        { kind: 'led', id: 'D1', pins: { anode: 'J5', cathode: 'J4' }, rotationDeg: 180, forwardVoltageVolts: 2 },
      ],
      wires: [{ id: 'W1', start: 'E1', end: 'F1', color: '#0088ff', bends: [{ xMm: 1, yMm: 5, heightMm: 3 }] }],
    },
  }
  await saveProject(custom)
  expect(await openProject(custom.id)).toEqual(custom)
})

test('only a newer draft is recoverable and renaming leaves unsaved edits intact', async () => {
  await saveProject(file)
  await saveDraft(file)
  expect(await getDraft()).toBeNull()
  const draft = { ...later, document: { ...file.document, components: [] } }
  await saveDraft(draft)
  await renameProject(file.id, '  Renamed  ')
  expect(await getDraft()).toEqual({ ...draft, name: 'Renamed' })
  await discardDraft()
  expect(await getDraft()).toBeNull()
  expect(await openProject(file.id)).toEqual({ ...file, name: 'Renamed' })
})

test('saving a lesson clears its recovery slot while retaining the parked free build', async () => {
  const free = { ...file, experiment: null, id: 'free', name: 'Free build' }
  await saveParked(free)
  await saveDraft(later)
  expect(await getDraft()).toEqual(later)
  await saveProject(later)
  expect(await getDraft()).toBeNull()
  expect(await getParked()).toEqual(free)
  await discardParked()
  expect(await getParked()).toBeNull()
})

test('list sorts newest first, upsert avoids duplicates, and delete removes only its target', async () => {
  await saveProject(file)
  await saveProject({ ...file, name: 'Old divider' })
  await saveProject({ ...later, id: 'other' })
  expect((await listProjects()).map(item => item.name)).toEqual(['Divider', 'Old divider'])
  await deleteProject(file.id)
  await expect(openProject(file.id)).rejects.toThrow(/no longer available/)
  await expect(renameProject(file.id, 'Missing')).rejects.toThrow(/no longer available/)
  expect((await listProjects()).map(item => item.id)).toEqual(['other'])
})

test('failed validation leaves the last good project and draft untouched', async () => {
  await saveProject(file)
  await saveDraft(later)
  const overlap = { ...file.document, components: [...file.document.components,
    { kind: 'resistor', id: 'R3', pins: { a: 'A28', b: 'A32' }, rotationDeg: 0, resistanceOhms: 10 } as const,
  ] }
  await expect(saveProject({ ...file, document: overlap })).rejects.toThrow(/occupied/)
  expect(await openProject(file.id)).toEqual(file)
  expect(await getDraft()).toEqual(later)
  expect(() => importProject('invalid')).toThrow(/JSON/)
  for (const invalid of [
    { schemaVersion: 2 }, { id: '' }, { name: '  ' }, { updatedAtIso: 'invalid' }, { readings: {} },
    { document: overlap }, { document: { ...file.document, boardLayoutId: 'unknown' } },
    { experiment: { ...file.experiment, version: 3 } },
    { experiment: { ...file.experiment, completedStepIds: ['midpoint'] } },
    { experiment: { ...file.experiment, activeStepId: null } },
  ]) expect(() => parseSaveFile({ ...file, ...invalid })).toThrow()
})

test('a corrupt local project does not prevent opening or managing other projects', async () => {
  await saveProject(file)
  const db = await openDB('circuitlab-3d')
  await db.put('projects', { id: 'bad', name: 'Damaged', document: {} })
  db.close()
  expect(await listProjects()).toHaveLength(2)
  await expect(openProject('bad')).rejects.toThrow()
  await deleteProject('bad')
  expect(await openProject(file.id)).toEqual(file)
})

test('quota and disabled storage errors offer JSON backup and preserve the previous save', async () => {
  await saveProject(file)
  await saveDraft(later)
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  await expect(saveProject(later)).rejects.toThrow(/full.*Export JSON/)
  expect(await getDraft()).toEqual(later)
  expect(await openProject(file.id)).toEqual(file)
  vi.stubGlobal('indexedDB', undefined)
  await expect(saveDraft(file)).rejects.toThrow(/unavailable.*Export JSON/)
  expect(importProject(JSON.stringify(file)).document).toEqual(file.document)
})
