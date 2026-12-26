import type { CircuitDocument } from '../model/circuit'
import type { EditResult } from './contracts'

// The flag describes the transition in either direction, not the stored document.
interface Step {
  readonly document: CircuitDocument
  readonly electrical: boolean
  readonly next: Step | null
}

export interface History {
  readonly document: CircuitDocument
  readonly revision: number
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly past: Step | null
  readonly future: Step | null
}

function snapshot(document: CircuitDocument, revision: number, past: Step | null, future: Step | null): History {
  return { document, revision, past, future, canUndo: past !== null, canRedo: future !== null }
}

/** Seed with the next electrical revision when loading a different project. */
export function createHistory(document: CircuitDocument, revision = 0): History {
  return snapshot(document, revision, null, null)
}

export function commit(history: History, result: Extract<EditResult, { status: 'accepted' }>): History {
  if (result.document === history.document) return history
  const past = { document: history.document, electrical: result.electrical, next: history.past }
  return snapshot(result.document, history.revision + Number(result.electrical), past, null)
}

export function undo(history: History): History {
  const step = history.past
  if (!step) return history
  const future = { document: history.document, electrical: step.electrical, next: history.future }
  return snapshot(step.document, history.revision + Number(step.electrical), step.next, future)
}

export function redo(history: History): History {
  const step = history.future
  if (!step) return history
  const past = { document: history.document, electrical: step.electrical, next: history.past }
  return snapshot(step.document, history.revision + Number(step.electrical), past, step.next)
}
