import { useState } from 'react'
import { Boxes, Check, Lightbulb, Plus, Search, X } from 'lucide-react'
import { library, type PartKind } from './library'
import { Swatches } from './Swatches'
import { Thumbnail } from './Thumbnail'
import styles from './Parts.module.css'

export interface PaletteProps {
  active: PartKind | null
  onPick: (kind: PartKind) => void
  wireColor: string
  onWireColor: (color: string) => void
}

const kinds = Object.keys(library) as PartKind[]

export function Palette({ active, onPick, wireColor, onWireColor }: PaletteProps) {
  const [search, setSearch] = useState('')
  const matching = kinds.filter(kind => {
    const { name, detail, keywords } = library[kind]
    return [name, detail, keywords].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  })
  return (
    <section className={styles.palette} aria-label="Components">
      <h2><Boxes size={17} />Components</h2>
      <div className={styles.search}>
        <Search size={15} />
        <input type="search" aria-label="Search components" placeholder="Search components"
          value={search} onChange={event => setSearch(event.target.value)} />
        {search && (
          <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>
            <X size={14} />
          </button>
        )}
      </div>
      <div className={styles.tray}>
        {matching.map(kind => {
          const { name, detail } = library[kind]
          return (
            <button className={styles.part} type="button" key={kind} aria-label={name}
              aria-pressed={kind === active} onClick={() => onPick(kind)}>
              <Thumbnail kind={kind} color={wireColor} />
              <span>{name}<small>{detail}</small></span>
              {kind === active ? <Check size={15} /> : <Plus size={15} />}
            </button>
          )
        })}
        {!matching.length && <p role="status">No matching components.</p>}
      </div>
      <div className={styles.wireOptions}>
        <h3>Wire color</h3>
        <Swatches color={wireColor} onChange={onWireColor} />
      </div>
      <div className={styles.help}>
        {active ? (
          <p role="status"><Lightbulb size={16} />{library[active].tip}</p>
        ) : (
          <><span>Rotate <kbd>R</kbd></span><span>Cancel <kbd>Esc</kbd></span></>
        )}
      </div>
    </section>
  )
}
