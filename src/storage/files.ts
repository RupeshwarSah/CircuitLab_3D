import { z } from 'zod'
import { board } from '../board'
import { experiments } from '../lessons/content'
import { isProgressValid } from '../lessons/engine/progress'
import { parseDocument } from '../model'
import type { SaveFile } from './contracts'

const text = z.string().trim().min(1)
const snapshot = z.strictObject({
  schemaVersion: z.literal(1, 'Unsupported project version.'),
  id: z.string().min(1).refine(id => id.trim() === id, 'Invalid project ID.'),
  name: text,
  updatedAtIso: z.iso.datetime({ offset: true }),
  document: z.unknown(),
  experiment: z.strictObject({
    experimentId: text,
    version: z.number().int().positive(),
    completedStepIds: z.array(text),
    activeStepId: text.nullable(),
  }).nullable(),
})

/** Validate both imported JSON and records read back from the browser. */
export function parseSaveFile(input: unknown): SaveFile {
  const result = snapshot.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue
      ? `${issue.path.join('.') || 'Project'}: ${issue.message}`
      : 'Invalid project file.')
  }
  const { document, experiment, ...metadata } = result.data
  if (experiment) {
    const lesson = experiments.find(item => item.id === experiment.experimentId)
    if (!lesson || !isProgressValid(lesson, experiment)) {
      throw new Error('The experiment version or saved steps do not match this lesson.')
    }
  }
  return { ...metadata, document: parseDocument(document, board), experiment }
}

// randomUUID is secure-context only. A local HTTP preview still supports getRandomValues.
export function createProjectId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
}

export function importProject(json: string): SaveFile {
  let input: unknown
  try {
    input = JSON.parse(json)
  } catch {
    throw new Error('This file is not valid JSON. Choose an exported CircuitLab project.')
  }
  // Opening a backup must never silently overwrite an existing project.
  return { ...parseSaveFile(input), id: createProjectId(), updatedAtIso: new Date().toISOString() }
}

export function downloadProject(file: SaveFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.download = `${file.name.replace(/[\\/:*?"<>|]/g, '_')}.json`
  link.href = URL.createObjectURL(blob)
  link.click()
  // Keep the URL alive until the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
