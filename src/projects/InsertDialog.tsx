import { useEffect, useState } from 'react'
import type { CircuitDocument } from '../contracts'
import { listProjects, openProject, type ProjectSummary } from '../storage'
import { Popup } from './ProjectDialogs'
import styles from './projects.module.css'

export type Insert = (source: CircuitDocument, columns: number) => void

export function InsertDialog({ onInsert, onClose }: { onInsert: Insert; onClose: () => void }) {
  const [items, setItems] = useState<ProjectSummary[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void listProjects().then(setItems, () => setError('Cannot read projects.'))
  }, [])
  return (
    <Popup title="Insert subcircuit" onClose={busy ? undefined : onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          setBusy(true)
          try {
            const source = await openProject(String(data.get('source')))
            onInsert(source.document, Number(data.get('offset')))
            onClose()
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Cannot insert this project.')
            setBusy(false)
          }
        }}
      >
        <p>
          Save a circuit as a project to reuse it here. Each copy has editable parts and wires. Sockets on
          the same strip or rail connect automatically.
        </p>
        <label>
          Saved circuit
          <select required name="source">
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Column offset
          <input type="number" name="offset" min="-62" max="62" defaultValue="0" required />
        </label>
        <p>
          Use positive numbers to shift right or negative numbers to shift left. Undo removes the whole
          copy.
        </p>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={styles.primary} disabled={!items.length || busy}>
            Insert copy
          </button>
        </footer>
      </form>
    </Popup>
  )
}
