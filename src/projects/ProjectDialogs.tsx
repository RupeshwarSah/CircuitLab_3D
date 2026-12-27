import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CircuitBoard, Download, FilePlus2, FolderOpen, Save, Upload, X } from 'lucide-react'
import styles from './projects.module.css'

interface PopupProps {
  title: string
  children: ReactNode
  onClose?: (() => void) | undefined
  anchor?: DOMRect
}

export function Popup({ title, children, onClose, anchor }: PopupProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={anchor ? styles.popover : styles.dialog}
      style={anchor && { left: anchor.left, top: anchor.bottom + 6 }}
      aria-label={anchor ? title : undefined}
      aria-labelledby={anchor ? undefined : heading}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
      onKeyDown={(event) => {
        if (!anchor || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
        const index = buttons.indexOf(event.target as HTMLButtonElement)
        const step = event.key === 'ArrowDown' ? 1 : -1
        buttons[(index + step + buttons.length) % buttons.length]?.focus()
        event.preventDefault()
      }}
    >
      <div>
        {!anchor && (
          <header>
            <h2 id={heading}>{title}</h2>
            {onClose && (
              <button type="button" aria-label="Close dialog" onClick={onClose}>
                <X size={16} />
              </button>
            )}
          </header>
        )}
        {children}
      </div>
    </dialog>
  )
}

interface MenuProps {
  anchor: DOMRect
  onClose: () => void
  onInsert?: (() => void) | undefined
  onNew: () => void
  onDemo: () => void
  onOpen: () => void
  onSaveAs: () => void
  onExport: () => void
  onImport: (file: File) => void
}

export function ProjectMenu(props: MenuProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <Popup title="Projects" anchor={props.anchor} onClose={props.onClose}>
      <button onClick={props.onNew}>
        <FilePlus2 />
        New circuit
      </button>
      <button onClick={props.onOpen}>
        <FolderOpen />
        Open project
      </button>
      {props.onInsert && (
        <button onClick={props.onInsert}>
          <CircuitBoard />
          Insert subcircuit
        </button>
      )}
      <button onClick={props.onSaveAs}>
        <Save />
        Save as
      </button>
      <hr />
      <input
        type="file"
        accept=".json,application/json"
        hidden
        ref={fileInput}
        aria-label="Import JSON"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) props.onImport(file)
        }}
      />
      <button onClick={() => fileInput.current?.click()}>
        <Upload />
        Import JSON
      </button>
      <button onClick={props.onExport}>
        <Download />
        Export JSON
      </button>
      <hr />
      <button onClick={props.onDemo}>
        <CircuitBoard />
        Load demo
      </button>
    </Popup>
  )
}

interface SaveProps {
  name: string
  saving: boolean
  onSave: (name: string) => void
  onClose: () => void
}

export function SaveDialog({ name, saving, onSave, onClose }: SaveProps) {
  const [value, setValue] = useState(name)
  return (
    <Popup title="Save as" onClose={saving ? undefined : onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSave(value.trim())
        }}
      >
        <label>
          Project name
          <input
            data-initial-focus
            required
            value={value}
            disabled={saving}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <p>Save a new copy in this browser. Export JSON to use it on another device.</p>
        <footer>
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.primary} disabled={!value.trim() || saving}>
            {saving ? 'Saving…' : 'Save project'}
          </button>
        </footer>
      </form>
    </Popup>
  )
}
