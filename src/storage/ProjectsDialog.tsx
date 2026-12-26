import { useEffect, useId, useRef, useState } from 'react'
import { Download, FolderOpen, Pencil, Trash2, Upload, X } from 'lucide-react'
import type { SaveFile } from './contracts'
import { deleteProject, listProjects, openProject, renameProject, type ProjectSummary } from './database'
import { downloadProject, importProject } from './files'
import styles from './projects.module.css'

interface ProjectsDialogProps {
  onLoad: (file: SaveFile) => void
  onImport?: (file: SaveFile) => void
  onRename?: (file: SaveFile) => void
  onDelete?: (id: string) => void
  onClose: () => void
  onError: (message: string) => void
}

type Edit = { kind: 'rename'; id: string; name: string } | { kind: 'delete'; id: string }

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function ProjectsDialog({
  onLoad, onImport = onLoad, onRename, onDelete, onClose, onError,
}: ProjectsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const title = useId()
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [editing, setEditing] = useState<Edit | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    let active = true
    listProjects().then(
      files => { if (active) setProjects(files) },
      reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not list projects.') },
    )
    return () => {
      active = false
      dialog.close()
    }
  }, [])

  async function run(operation: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await operation()
      setEditing(null)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not complete this action.'
      setError(message)
      onError(message)
    } finally {
      setBusy(false)
    }
  }

  function row({ id, name, updatedAtIso }: ProjectSummary) {
    if (editing?.id === id && editing.kind === 'rename') {
      return (
        <form onSubmit={event => {
          event.preventDefault()
          void run(async () => {
            const file = await renameProject(id, editing.name)
            setProjects(items => items?.map(item => item.id === id ? file : item) ?? [])
            onRename?.(file)
          })
        }}>
          <input
            autoFocus required aria-label="Project name" value={editing.name}
            onChange={event => setEditing({ ...editing, name: event.target.value })}
          />
          <button type="button" onClick={() => setEditing(null)}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={!editing.name.trim()}>Rename</button>
        </form>
      )
    }
    if (editing?.id === id) {
      return (
        <>
          <strong>Delete “{name}” from this browser?</strong>
          <button autoFocus onClick={() => setEditing(null)}>Cancel</button>
          <button className={styles.danger} onClick={() => void run(async () => {
            await deleteProject(id)
            setProjects(items => items?.filter(item => item.id !== id) ?? [])
            onDelete?.(id)
          })}>Delete</button>
        </>
      )
    }
    return (
      <>
        <button className={styles.open} aria-label={`Open ${name}`} title={`Open ${name}`}
          onClick={() => void run(async () => onLoad(await openProject(id)))}>
          <span className={styles.info}>
            <strong>{name}</strong>
            {updatedAtIso && <time dateTime={updatedAtIso}>{dateFormat.format(new Date(updatedAtIso))}</time>}
          </span>
          <span className={styles.action}>Open</span>
        </button>
        <button title="Rename" aria-label={`Rename ${name}`}
          onClick={() => setEditing({ kind: 'rename', id, name })}><Pencil size={15} /></button>
        <button title="Export JSON" aria-label={`Export ${name}`}
          onClick={() => void run(async () => downloadProject(await openProject(id)))}><Download size={16} /></button>
        <button title="Delete" aria-label={`Delete ${name}`} className={styles.remove}
          onClick={() => setEditing({ kind: 'delete', id })}><Trash2 size={15} /></button>
      </>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={title}
      onCancel={event => {
        event.preventDefault()
        if (busy) return
        if (editing) setEditing(null)
        else onClose()
      }}
      onClick={event => { if (!busy && event.target === event.currentTarget) onClose() }}
    >
      <section>
        <header>
          <h2 id={title}>Projects</h2>
          <button aria-label="Close projects" onClick={onClose} disabled={busy}><X size={18} /></button>
        </header>
        <p>Saved in this browser. Export a JSON backup to take your circuit elsewhere.</p>
        {error && <p role="alert">{error}</p>}
        <fieldset disabled={busy} aria-busy={busy}>
          {projects === null && !error && <p role="status">Loading projects…</p>}
          {projects?.length === 0 && (
            <div className={styles.empty}>
              <FolderOpen size={24} />
              <strong>No saved projects yet</strong>
              <span>Save a circuit from the workbench or import a backup.</span>
            </div>
          )}
          {projects && projects.length > 0 && (
            <ul>{projects.map(project => <li key={project.id}>{row(project)}</li>)}</ul>
          )}
          <input
            ref={importRef} type="file" hidden accept=".json,application/json" aria-label="Import JSON"
            onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void run(async () => onImport(importProject(await file.text())))
            }}
          />
          <button onClick={() => importRef.current?.click()}><Upload size={16} />Import JSON</button>
        </fieldset>
      </section>
    </dialog>
  )
}
