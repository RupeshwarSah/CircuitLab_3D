import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SaveFile } from './contracts'
import { parseSaveFile } from './files'

interface LabDatabase extends DBSchema {
  projects: { key: string; value: SaveFile }
  drafts: { key: 'current' | 'parked'; value: SaveFile }
}

async function withDatabase<T>(work: (db: IDBPDatabase<LabDatabase>) => Promise<T>): Promise<T> {
  let db: IDBPDatabase<LabDatabase> | undefined
  try {
    db = await openDB<LabDatabase>('circuitlab-3d', 1, {
      upgrade(database) {
        database.createObjectStore('projects', { keyPath: 'id' })
        database.createObjectStore('drafts')
      },
    })
    return await work(db)
  } catch (error) {
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      throw new Error('Local storage is full. Export JSON to keep your changes.', { cause: error })
    }
    if (!db || error instanceof DOMException) {
      throw new Error('Local storage is unavailable. Export JSON to keep your changes.', { cause: error })
    }
    throw error
  } finally {
    db?.close()
  }
}

export async function saveProject(file: SaveFile): Promise<void> {
  const project = parseSaveFile(file)
  await withDatabase(async db => {
    // Only discard recovery data if the named snapshot also commits.
    const tx = db.transaction(['projects', 'drafts'], 'readwrite')
    await Promise.all([
      tx.objectStore('projects').put(project),
      tx.objectStore('drafts').delete('current'),
      tx.done,
    ])
  })
}

export async function saveDraft(file: SaveFile): Promise<void> {
  const draft = parseSaveFile(file)
  await withDatabase(db => db.put('drafts', draft, 'current'))
}

export async function getDraft(): Promise<SaveFile | null> {
  return withDatabase(async db => {
    const tx = db.transaction(['projects', 'drafts'])
    const stored = await tx.objectStore('drafts').get('current')
    if (!stored) return null
    const draft = parseSaveFile(stored)
    const saved = await tx.objectStore('projects').get(draft.id)
    if (!saved) return draft
    if (Date.parse(saved.updatedAtIso) >= Date.parse(draft.updatedAtIso)) return null
    return { ...draft, name: saved.name }
  })
}

export async function discardDraft(): Promise<void> {
  await withDatabase(db => db.delete('drafts', 'current'))
}

/** Free-build workspace parked independently while a lesson is running. */
export async function saveParked(file: SaveFile): Promise<void> {
  const parked = parseSaveFile(file)
  await withDatabase(db => db.put('drafts', parked, 'parked'))
}

export async function getParked(): Promise<SaveFile | null> {
  const stored = await withDatabase(db => db.get('drafts', 'parked'))
  return stored ? parseSaveFile(stored) : null
}

export async function discardParked(): Promise<void> {
  await withDatabase(db => db.delete('drafts', 'parked'))
}

export type ProjectSummary = Pick<SaveFile, 'id' | 'name' | 'updatedAtIso'>

export async function listProjects(): Promise<ProjectSummary[]> {
  const files = await withDatabase(db => db.getAll('projects'))
  // Validate each project on open. A damaged entry must not hide other projects.
  return files.map(({ id, name, updatedAtIso }) => ({
    id,
    name: typeof name === 'string' && name.trim() ? name : 'Untitled project',
    updatedAtIso: typeof updatedAtIso === 'string' && Number.isFinite(Date.parse(updatedAtIso))
      ? updatedAtIso : '',
  })).sort((a, b) => (Date.parse(b.updatedAtIso) || 0) - (Date.parse(a.updatedAtIso) || 0))
}

export async function openProject(id: string): Promise<SaveFile> {
  const project = await withDatabase(db => db.get('projects', id))
  if (!project) throw new Error('This project is no longer available.')
  return parseSaveFile(project)
}

export async function renameProject(id: string, name: string): Promise<SaveFile> {
  return withDatabase(async db => {
    const tx = db.transaction('projects', 'readwrite')
    const saved = await tx.store.get(id)
    if (!saved) throw new Error('This project is no longer available.')
    // Preserve the circuit timestamp so a rename cannot eclipse newer unsaved edits.
    const renamed = parseSaveFile({ ...saved, name })
    await Promise.all([tx.store.put(renamed), tx.done])
    return renamed
  })
}

export async function deleteProject(id: string): Promise<void> {
  await withDatabase(db => db.delete('projects', id))
}
