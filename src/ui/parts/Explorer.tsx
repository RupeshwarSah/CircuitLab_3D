import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import styles from './Explorer.module.css'

export interface Entry {
  id: string
  category: string
  name: string
  detail: string
  keywords: string
}

export function matches(entry: Entry, query: string) {
  const text = [entry.name, entry.detail, entry.keywords, entry.category].join(' ').toLowerCase()
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

interface Props<T extends Entry> {
  title: string
  entries: T[]
  initialSearch?: string
  onClose: () => void
  children: (entry: T, select: (id: string) => void) => ReactNode
}

export function Explorer<T extends Entry>({ title, entries, initialSearch, onClose, children }: Props<T>) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState(initialSearch ?? '')
  const [category, setCategory] = useState('')
  const [id, setId] = useState('')
  const results = entries.filter(
    (entry) => (!category || entry.category === category) && matches(entry, query),
  )
  const selected = results.find((entry) => entry.id === id) ?? results[0]
  const categories = Array.from(new Set(entries.map((entry) => entry.category)))
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={styles.dialog}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" onClick={onClose} aria-label={'Close ' + title}>
          <X size={18} />
        </button>
      </header>
      <div className={styles.toolbar}>
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label={'Search ' + title}
            placeholder="Search by name or keyword"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All categories ({entries.length})</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className={styles.body}>
        <nav aria-label={title + ' results'}>
          {results.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-label={item.name}
              aria-pressed={item === selected}
              onClick={() => setId(item.id)}
            >
              <span>
                {item.name}
                <small>{item.detail}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {!results.length && <p role="status">No matches. Try another category or search term.</p>}
        </nav>
        {selected && (
          <section key={selected.id}>
            <span>{selected.category}</span>
            <h3>{selected.name}</h3>
            {children(selected, (next) => {
              setQuery('')
              setCategory('')
              setId(next)
            })}
          </section>
        )}
      </div>
    </dialog>
  )
}
