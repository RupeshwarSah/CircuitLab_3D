import { useState } from 'react'
import { Boxes, Check, FlaskConical, Lightbulb, Plus, Search, X } from 'lucide-react'
import { registry, type Preset } from '../../registry'
import { library, type PartKind } from './library'
import { Swatches } from './Swatches'
import { Thumbnail } from './Thumbnail'
import { options, readVariants, type Option } from './variants'
import { matches } from './Explorer'
import { Catalogue } from './Catalogue'
import styles from './Parts.module.css'

export interface PaletteProps {
  active: PartKind | null
  onPick: (kind: PartKind) => void
  wireColor: string
  onWireColor: (color: string) => void
  device?: Preset | null | undefined
  onDevice?: (device: Preset) => void
  onGallery?: () => void
}

export function Palette({
  active,
  onPick,
  wireColor,
  onWireColor,
  device,
  onDevice,
  onGallery,
}: PaletteProps) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [variants, setVariants] = useState(readVariants)
  const entries = options(variants)
  const matching = entries.filter((item) => matches(item, search))

  function add({ id, preset }: Option) {
    if (!preset) onPick('wire')
    else if (Object.hasOwn(library, id)) onPick(id as PartKind)
    else onDevice?.(preset)
    setOpen(false)
  }

  const activeId = active && device ? (device.variant ? 'custom/' + device.variant : device.model) : active
  const tip =
    active === 'device' ? device && registry[device.model].description : active && library[active].tip

  function card(item: Option) {
    const { id, name, detail, preset } = item
    const chosen = id === activeId
    return (
      <button
        className={styles.part}
        type="button"
        key={id}
        aria-label={name}
        aria-pressed={chosen}
        onClick={() => add(item)}
      >
        {Object.hasOwn(library, id) ? (
          <Thumbnail kind={id as PartKind} color={wireColor} />
        ) : (
          preset && (
            <Thumbnail
              kind={Object.hasOwn(library, preset.model) ? (preset.model as PartKind) : 'device'}
              model={preset.asset ?? preset.model}
            />
          )
        )}
        <span>
          {name}
          <small>{detail}</small>
        </span>
        {chosen ? <Check size={15} /> : <Plus size={15} />}
      </button>
    )
  }

  return (
    <>
      <section className={styles.palette} aria-label="Components">
        <h2>
          <Boxes size={17} />
          Components
        </h2>
        <div className={styles.tools}>
          <button type="button" onClick={() => setOpen(true)}>
            <Plus size={15} />
            Add Component
          </button>
          {onGallery && (
            <button type="button" onClick={onGallery}>
              <FlaskConical size={15} />
              Project gallery
            </button>
          )}
        </div>
        <div className={styles.search}>
          <Search size={15} />
          <input
            type="search"
            aria-label="Search components"
            placeholder="Name or part number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </div>
        <div className={styles.tray}>
          {matching.map(card)}
          {!matching.length && <p role="status">No matching components.</p>}
        </div>
        <div className={styles.wireOptions}>
          <h3>Wire color</h3>
          <Swatches color={wireColor} onChange={onWireColor} />
        </div>
        <div className={styles.help}>
          {tip ? (
            <p role="status">
              <Lightbulb size={16} />
              {tip}
            </p>
          ) : (
            <>
              <span>
                Rotate <kbd>R</kbd>
              </span>
              <span>
                Cancel <kbd>Esc</kbd>
              </span>
            </>
          )}
        </div>
      </section>
      {open && (
        <Catalogue
          entries={entries}
          variants={variants}
          onChange={setVariants}
          onClose={() => setOpen(false)}
          onAdd={add}
          search={search}
        />
      )}
    </>
  )
}
