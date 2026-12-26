import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { board } from '../board'
import type { CircuitDocument } from '../contracts'
import { occupancy, socketDescription } from './navigation'
import styles from './HolePicker.module.css'

export { adjacentHole } from './navigation'

interface HolePickerProps {
  document: CircuitDocument
  focused: string | null
  onFocusHole: (id: string | null) => void
  onChoose: (id: string) => void
  message: string
}

function searchKey(input: string) {
  return input.toLowerCase().trim().replace(/[.\s]/g, '').replace('+', 'plus').replace(/[-−]/, 'minus')
}

const sockets = board.holes.map(({ id }) => ({ id, key: searchKey(id) }))
const socketIds = new Map(sockets.map(({ key, id }) => [key, id]))

export function HolePicker({ document, focused, onFocusHole, onChoose, message }: HolePickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const selected = useRef<HTMLLIElement>(null)
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const occupied = useMemo(() => occupancy(document), [document])
  const key = searchKey(query ?? '')
  const options = key ? sockets.filter(socket => socket.key.startsWith(key)) : sockets
  // A partial search must never silently commit a different socket.
  const active = highlight ?? (query === null ? focused : socketIds.get(key))
  const expanded = open && options.length > 0

  useEffect(() => {
    if (expanded) selected.current?.scrollIntoView?.({ block: 'nearest' })
  }, [expanded, active])

  // Select after React replaces aliases such as "top + 1" with a canonical ID.
  useLayoutEffect(() => {
    if (!open && input.current?.matches(':focus')) input.current.select()
  }, [open, focused])

  function close() {
    setOpen(false)
    setQuery(null)
    setHighlight(null)
  }

  function choose(id: string | null | undefined) {
    input.current?.focus()
    if (!id) {
      setOpen(true)
      return
    }
    close()
    onFocusHole(id)
    onChoose(id)
  }

  function step(offset: number) {
    const index = options.findIndex(socket => socket.id === active)
    const next = index < 0 && offset < 0 ? options.length - 1 : index + offset
    const socket = options[Math.max(0, Math.min(next, options.length - 1))]
    if (!socket) return
    setOpen(true)
    setHighlight(socket.id)
    onFocusHole(socket.id)
  }

  return (
    <div className={styles.picker} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) close()
    }}>
      <span className={styles.srOnly} id="board-navigation-help">
        Use arrow keys to navigate sockets. Enter selects or places. R rotates.
        Escape cancels. Use the Socket field to jump to a terminal or rail.
      </span>
      <span className={styles.srOnly} id={`${uid}-help`}>
        Type a socket such as A1 or top.plus.1. Use up and down to browse. Enter chooses a socket.
      </span>
      <label htmlFor={uid}>Socket</label>
      <input
        id={uid}
        ref={input}
        className={styles.input}
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder="A1"
        aria-describedby={`${uid}-help`}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-invalid={open && !options.length}
        aria-controls={expanded ? `${uid}-list` : undefined}
        aria-activedescendant={expanded && active ? `${uid}-${active}` : undefined}
        value={query ?? focused ?? ''}
        onFocus={event => { event.currentTarget.select(); setOpen(true) }}
        onClick={() => setOpen(true)}
        onChange={event => {
          const text = event.currentTarget.value
          setQuery(text)
          setOpen(true)
          setHighlight(null)
          onFocusHole(socketIds.get(searchKey(text)) ?? null)
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          switch (event.key) {
            case 'ArrowDown': step(1); break
            case 'ArrowUp': step(-1); break
            case 'Enter': choose(active); break
            case 'Escape':
              // Once the list closes, Escape belongs to the active workbench tool.
              if (!open) return
              close()
              onFocusHole(null)
              break
            default: return
          }
          event.preventDefault()
          event.stopPropagation()
        }}
      />
      <button type="button" aria-label="Choose socket" title="Choose socket" onClick={() => choose(active)}>
        <ArrowRight size={16} aria-hidden />
      </button>
      {expanded && (
        <ul
          className={styles.list}
          id={`${uid}-list`}
          role="listbox"
          aria-label="Breadboard sockets"
          onMouseDown={event => event.preventDefault()}
        >
          {options.map(({ id }) => (
            <li
              key={id}
              id={`${uid}-${id}`}
              role="option"
              ref={active === id ? selected : null}
              aria-selected={active === id}
              aria-label={socketDescription(id, occupied.get(id))}
              onClick={() => choose(id)}
            >
              <span>{id}</span>
              {occupied.has(id) && <small>In use</small>}
            </li>
          ))}
        </ul>
      )}
      {open && !options.length && (
        <div className={styles.error} role="alert">Unknown socket. Try A1 or top.plus.1.</div>
      )}
      <span className={styles.srOnly} role="status" aria-label="Socket information">
        {focused && socketDescription(focused, occupied.get(focused))}
      </span>
      <span className={styles.srOnly} role="status" aria-label="Board feedback">{message}</span>
    </div>
  )
}
