import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  discardDraft, discardParked, getDraft, getParked, listProjects,
  saveDraft, saveParked, saveProject, type SaveFile,
} from '../storage'

export interface Workspace {
  guideId?:string
  file: SaveFile
  named: boolean
  dirty: boolean
}

interface Recovery {
  current: Workspace
  parked: Workspace | null
}

async function readRecovery(): Promise<Recovery | null> {
  const [draft, parked] = await Promise.all([getDraft(), getParked()])
  const current = draft ?? parked
  if (!current) return null
  const saved = await listProjects()
  function restore(file: SaveFile): Workspace {
    const project = saved.find(item => item.id === file.id)
    return {
      file: project ? { ...file, name: project.name } : file,
      named: Boolean(project),
      dirty: true,
    }
  }
  return {
    current: restore(current),
    parked: current.experiment && parked ? restore(parked) : null,
  }
}

export function timestamp(file: SaveFile): SaveFile {
  return { ...file, updatedAtIso: new Date().toISOString() }
}

export function useRecovery(
  file: SaveFile, dirty: boolean, saving: boolean, onError: (message: string) => void,
) {
  const [recovery, setRecovery] = useState<Recovery | null>()
  const [draft, setDraft] = useState<SaveFile | null>(null)
  const pending = useRef(Promise.resolve())
  const report = useEffectEvent((error: unknown) => {
    onError(error instanceof Error ? error.message : 'Could not save locally. Export JSON to keep your edits.')
  })

  // Order draft writes, explicit saves and switches so a delayed draft cannot undo a save.
  const enqueue = useCallback((write: () => Promise<void>) => {
    const operation = pending.current.then(write)
    pending.current = operation.catch(() => {})
    return operation
  }, [])

  useEffect(() => {
    let active = true
    readRecovery().then(result => {
      if (active) setRecovery(current => current === undefined ? result : current)
    }, error => {
      if (active) {
        setRecovery(null)
        report(error)
      }
    })
    return () => { active = false }
  }, [])

  const writeDraft = useCallback(async (next: SaveFile | null) => {
    if (next) await saveDraft(timestamp(next))
    else await discardDraft()
    setDraft(next)
  }, [])

  useEffect(() => {
    if (saving || recovery !== null || (dirty ? draft === file : !draft)) return
    const timer = setTimeout(() => {
      void enqueue(() => writeDraft(dirty ? file : null)).catch(error => report(error))
    }, dirty ? 500 : 0)
    return () => clearTimeout(timer)
  }, [file, dirty, draft, saving, recovery, enqueue, writeDraft])

  function replace(next: Workspace, park?: Workspace) {
    setRecovery(null)
    return enqueue(async () => {
      if (park?.dirty) await saveParked(timestamp(park.file))
      await writeDraft(next.dirty ? next.file : null)
      if (!next.file.experiment) await discardParked()
    })
  }

  function save(next: SaveFile) {
    return enqueue(async () => {
      await saveProject(next)
      setDraft(null)
    })
  }

  return { recovery, draftSaved: draft === file, replace, save }
}
