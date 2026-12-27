import { readModelCard } from './modelCard'
import { useState } from 'react'
import { models, registry, validParams, type DeviceModel, type Preset } from '../../registry'
import { Explorer } from './Explorer'
import styles from './Explorer.module.css'
import { assets, writeVariants, type Option } from './variants'
import { Parameters, readParams } from './Parameters'
import { library } from './library'

interface Props {
  entries: Option[]
  variants: Preset[]
  onChange: (variants: Preset[]) => void
  onClose: () => void
  onAdd: (entry: Option) => void
  search: string
}

function Sheet({
  entry,
  entries,
  variants,
  onChange,
  onAdd,
  select,
}: Props & {
  entry: Option
  select: (id: string) => void
}) {
  const [imported, setImported] = useState<Preset | null>(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const preset = imported ?? entry.preset
  if (!preset)
    return (
      <>
        <p>{library.wire.tip}</p>
        <footer>
          <button className={styles.primary} onClick={() => onAdd(entry)}>
            Place wire
          </button>
        </footer>
      </>
    )
  const { model, variant, params } = preset
  const definition = registry[model]
  const device = models.some((key) => key === model)
  function update(next: Preset[], id: string) {
    try {
      writeVariants(next)
      onChange(next)
      select(id)
    } catch {
      setError('Cannot save this variant. Check the values and allow browser storage.')
    }
  }
  if (editing)
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const name = String(data.get('name')).trim()
          if (!name || entries.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
            setError('Choose a unique component name.')
            return
          }
          const params = readParams(data, model)
          if (!validParams(model, params)) {
            setError('Check the parameter ranges.')
            return
          }
          const item: Preset = { variant: name, model, params }
          if (device) {
            const labels = definition.pins.map(
              (pin) => [pin.key, String(data.get('pin-' + pin.key)).trim()] as const,
            )
            if (
              labels.some(([, label]) => !label) ||
              new Set(labels.map(([, label]) => label)).size !== labels.length
            ) {
              setError('Each terminal needs a distinct label.')
              return
            }
            item.labels = Object.fromEntries(labels)
            const asset = data.get('asset') as DeviceModel
            if (asset !== model) item.asset = asset
          }
          update([item, ...variants], 'custom/' + name)
        }}
      >
        <p>
          Reuse the {definition.name} electrical model and set defaults for new instances. Saved in this
          browser.
        </p>
        <label>
          Variant name
          <input name="name" defaultValue={imported?.variant} required maxLength={80} autoFocus />
        </label>
        <Parameters preset={preset} />
        {device && (
          <>
            <h4>Pin labels</h4>
            {definition.pins.map(({ key, label }) => (
              <label key={key}>
                {key}
                <input
                  required
                  name={'pin-' + key}
                  maxLength={80}
                  defaultValue={preset.labels?.[key] ?? label}
                />
              </label>
            ))}
            <label>
              3D model with matching pin spacing
              <select name="asset" defaultValue={preset.asset ?? model}>
                {assets(model).map((key) => (
                  <option key={key} value={key}>
                    {registry[key].name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button
            type="button"
            onClick={() => {
              setImported(null)
              setEditing(false)
              setError('')
            }}
          >
            Cancel
          </button>
          <button className={styles.primary}>Save variant</button>
        </footer>
      </form>
    )
  return (
    <>
      <p>{definition.description}</p>
      <p>
        {[definition.aliases.join(' · '), definition.modes.join(' / ').toUpperCase()]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <small>Part numbers are search aids. These teaching models use simplified pinouts.</small>
      {model === 'nmos' && (
        <details>
          <summary>Import a SPICE model card</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              try {
                setImported(readModelCard(String(new FormData(event.currentTarget).get('card'))))
                setEditing(true)
                setError('')
              } catch (err) {
                setError((err as Error).message)
              }
            }}
          >
            <p>
              Only the NMOS level 1 threshold and gain are mapped. The lab assumes W/L = 1 and ignores body
              effects. Use SI numbers without suffixes.
            </p>
            <label>
              SPICE model card
              <input
                name="card"
                required
                maxLength={512}
                placeholder=".MODEL MyFET NMOS (LEVEL=1 VTO=2 KP=0.1)"
              />
            </label>
            <button>Review parameters</button>
          </form>
        </details>
      )}
      <h4>Terminals · {definition.placement === 'leads' ? 'place both leads' : 'place pin 1 first'}</h4>
      <table>
        <tbody>
          {definition.pins.map(({ key, label }, index) => (
            <tr key={key}>
              <td>
                {index + 1} · {key}
              </td>
              <td>{preset.labels?.[key] ?? label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>Parameters</h4>
      <table>
        <tbody>
          {Object.entries(definition.parameters).map(([key, field]) => (
            <tr key={key}>
              <td>
                {field.label} <small>{field.choices ? '' : field.min + ' – ' + field.max}</small>
              </td>
              <td>
                {field.choices?.[params[key]!] ?? params[key]} {field.unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <p role="alert">{error}</p>}
      <footer>
        <button onClick={() => setEditing(true)}>Create variant</button>
        {variant && (
          <button
            onClick={() =>
              update(
                variants.filter((v) => v !== preset),
                model,
              )
            }
          >
            Remove variant
          </button>
        )}
        <button className={styles.primary} onClick={() => onAdd(entry)}>
          Add to board
        </button>
      </footer>
    </>
  )
}

export function Catalogue(props: Props) {
  return (
    <Explorer
      title="Add Component"
      entries={props.entries}
      onClose={props.onClose}
      initialSearch={props.search}
    >
      {(entry, select) => <Sheet {...props} entry={entry} select={select} />}
    </Explorer>
  )
}
