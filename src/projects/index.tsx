import { InsertDialog, type Insert } from './InsertDialog'
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { CircuitDocument, ExperimentDefinition, ExperimentProgress, SaveFile } from '../contracts'
import { demo } from '../demo'
import { initialProgress } from '../lessons/engine/progress'
import { ProjectsDialog, downloadProject, importProject } from '../storage'
import { createProjectId } from '../storage/files'
import { Popup, ProjectMenu, SaveDialog } from './ProjectDialogs'
import { timestamp, useRecovery, type Workspace } from './useRecovery'
import styles from './projects.module.css'

interface ProjectOptions {
  document: CircuitDocument
  progress: ExperimentProgress | null
  onInsert?: Insert
  onLoad: (file: SaveFile) => void
  onError: (text: string) => void
  onNotice: (text: string) => void
}

type Dialog =
  | { kind: 'menu'; anchor: DOMRect }
  | { kind: 'save' | 'open' | 'insert' }
  | { kind: 'confirm'; next: Workspace; names: string[] }

function fresh(
  name: string,
  document: CircuitDocument,
  experiment: ExperimentProgress | null = null,
): Workspace {
  return {
    file: {
      schemaVersion: 1,
      id: createProjectId(),
      name,
      document,
      experiment,
      updatedAtIso: new Date().toISOString(),
    },
    named: false,
    dirty: false,
  }
}

export function useProjects({ document, progress, onInsert, onLoad, onError, onNotice }: ProjectOptions) {
  const [active, setActive] = useState(() => fresh('LED starter', document, progress))
  const [dialog, showDialog] = useState<Dialog | null>(null)
  const upload = useRef<File | null>(null)
  const [saving, setSaving] = useState(false)
  const parked = useRef<Workspace | null>(null)
  const file = useMemo(() => {
    if (active.file.document === document && active.file.experiment === progress) return active.file
    return { ...active.file, document, experiment: progress }
  }, [active.file, document, progress])
  const dirty = active.dirty || file !== active.file
  const store = useRecovery(file, dirty, saving, onError)
  const { recovery } = store

  function setDialog(next: Dialog | null) {
    // Dismissing or replacing the menu cancels a pending file selection.
    upload.current = null
    showDialog(next)
  }

  const close = () => setDialog(null)

  function report(error: unknown) {
    onError(
      error instanceof Error
        ? error.message
        : 'Could not access this project. Export JSON to keep your edits.',
    )
  }

  function load(next: Workspace, restoring?: Workspace | null) {
    const freeBuild =
      next.file.experiment && !progress && restoring === undefined
        ? { file, named: active.named, dirty }
        : undefined
    if (next.file.experiment) parked.current = freeBuild ?? restoring ?? parked.current
    else parked.current = null
    void store.replace(next, freeBuild).catch(report)
    close()
    setActive(next)
    onLoad(next.file)
  }

  function request(next: Workspace) {
    // Finish saving before a lesson can park or restore the active workspace.
    if (saving) {
      onNotice('Saving this project. Try switching again when the save finishes.')
      return
    }
    const names: string[] = []
    if (dirty && (progress || !next.file.experiment)) names.push(file.name)
    if (!next.file.experiment && parked.current?.dirty && next !== parked.current) {
      names.push(parked.current.file.name)
    }
    if (names.length) setDialog({ kind: 'confirm', next, names })
    else load(next)
  }

  function startExperiment(experiment: ExperimentDefinition) {
    request(fresh(experiment.title, experiment.starter, initialProgress(experiment)))
  }

  function exitExperiment() {
    request(parked.current ?? fresh('LED starter', demo))
  }

  function updateMetadata(id: string, name?: string) {
    function update(workspace: Workspace): Workspace {
      if (workspace.file.id !== id) return workspace
      if (name) return { ...workspace, file: { ...workspace.file, name } }
      // Deleting a named snapshot must leave the active canvas available for Save as.
      return { ...workspace, file: { ...workspace.file, id: createProjectId() }, named: false }
    }
    if (parked.current?.file.id === id) {
      const next = update(parked.current)
      parked.current = next
      void store.replace({ file, dirty, named: active.named }, next).catch(report)
    }
    setActive(update(active))
  }

  async function save(name?: string) {
    if (saving || name === '') return
    const next = timestamp(name ? { ...file, name, id: createProjectId() } : file)
    setSaving(true)
    try {
      await store.save(next)
      setActive((current) =>
        current === active ? { ...current, file: next, named: true, dirty: false } : current,
      )
      onNotice('Project saved in this browser.')
    } catch (error) {
      report(error)
    } finally {
      if (name) close()
      setSaving(false)
    }
  }

  function onSave() {
    if (active.named) void save()
    else setDialog({ kind: 'save' })
  }

  function onProject(event: MouseEvent<HTMLButtonElement>) {
    if (!saving) setDialog({ kind: 'menu', anchor: event.currentTarget.getBoundingClientRect() })
  }

  function openImport(imported: SaveFile) {
    request({ file: imported, named: false, dirty: true })
  }

  async function readImport(selected: File) {
    upload.current = selected
    try {
      const text = await selected.text()
      if (upload.current === selected) openImport(importProject(text))
    } catch (error) {
      if (upload.current !== selected) return
      close()
      report(error)
    }
  }

  let dialogs: ReactNode = null
  if (recovery) {
    const { current, parked: freeBuild } = recovery
    dialogs = (
      <Popup title="Recover unsaved changes?">
        <p>
          A newer draft of <strong>{current.file.name}</strong> is available on this device.
        </p>
        {freeBuild && <p>Your workbench “{freeBuild.file.name}” is also preserved.</p>}
        <footer>
          <button onClick={() => load(freeBuild ?? active)}>Discard draft</button>
          <button data-initial-focus className={styles.primary} onClick={() => load(current, freeBuild)}>
            Resume draft
          </button>
        </footer>
      </Popup>
    )
  } else if (dialog?.kind === 'menu') {
    dialogs = (
      <ProjectMenu
        anchor={dialog.anchor}
        onClose={close}
        onInsert={onInsert ? () => setDialog({ kind: 'insert' }) : undefined}
        onNew={() => request(fresh('Untitled circuit', { ...document, components: [], wires: [] }))}
        onDemo={() => request(fresh('LED starter', demo))}
        onSaveAs={() => setDialog({ kind: 'save' })}
        onOpen={() => setDialog({ kind: 'open' })}
        onExport={() => {
          close()
          downloadProject(timestamp(file))
        }}
        onImport={readImport}
      />
    )
  } else if (dialog?.kind === 'insert' && onInsert) {
    dialogs = <InsertDialog onClose={close} onInsert={onInsert} />
  } else if (dialog?.kind === 'open') {
    dialogs = (
      <ProjectsDialog
        onClose={close}
        onLoad={(loaded) => request({ file: loaded, named: true, dirty: false })}
        onImport={openImport}
        onRename={(renamed) => updateMetadata(renamed.id, renamed.name)}
        onDelete={(id) => updateMetadata(id)}
        onError={onError}
      />
    )
  } else if (dialog?.kind === 'save') {
    dialogs = <SaveDialog name={file.name} saving={saving} onSave={save} onClose={close} />
  } else if (dialog?.kind === 'confirm') {
    dialogs = (
      <Popup title="Discard changes?" onClose={close}>
        <p>Unsaved changes to {dialog.names.map((name) => `“${name}”`).join(' and ')} will be lost.</p>
        <footer>
          <button data-initial-focus onClick={close}>
            Cancel
          </button>
          <button className={styles.danger} onClick={() => load(dialog.next)}>
            Discard changes
          </button>
        </footer>
      </Popup>
    )
  }

  const saveStatus = saving
    ? 'Saving…'
    : dirty
      ? store.draftSaved
        ? 'Draft saved'
        : 'Unsaved'
      : active.named
        ? 'Saved'
        : 'Local project'
  return {
    openGallery: (project: SaveFile) =>
      request({ ...fresh(project.name, project.document), guideId: project.id }),
    guideId: active.guideId,
    projectName: file.name,
    saveStatus,
    onProject,
    onSave,
    dialogs,
    startExperiment,
    exitExperiment,
    dirty,
  }
}
