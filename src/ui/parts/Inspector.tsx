import { registry, validParams, type Preset } from '../../registry'
import { Parameters, readParams } from './Parameters'
import { useState } from 'react'
import { Check, Move, RotateCw, SlidersHorizontal, Trash2, TriangleAlert } from 'lucide-react'
import { library, type PartKind } from './library'
import { Swatches } from './Swatches'
import { Thumbnail } from './Thumbnail'
import styles from './Parts.module.css'

export interface PartSelection {
  device?: Preset | undefined
  kind: PartKind
  id: string
  holes?: readonly string[]
  value?: number | null | undefined
  closed?: boolean | undefined
  color?: string | undefined
  voltage?: number | null | undefined
  current?: number | null | undefined
  diagnostic?: string | undefined
}

export interface InspectorProps {
  onParams?: (params: Record<string, number>) => void
  selection: PartSelection | null
  counts?: Partial<Record<PartKind, number>> | undefined
  onValue: (value: number) => void
  onToggle: () => void
  onWireColor: (color: string) => void
  onRotate: () => void
  onMove: () => void
  onDelete: () => void
}

const resistanceUnits = { Ω: 1, kΩ: 1e3, MΩ: 1e6 }
type ResistanceUnit = keyof typeof resistanceUnits

interface ValueEditorProps {
  kind: 'resistor' | 'battery'
  value: number
  onValue: InspectorProps['onValue']
}

function ValueEditor({ kind, value, onValue }: ValueEditorProps) {
  const [draft, setDraft] = useState(String(value))
  const [unit, setUnit] = useState<ResistanceUnit>('Ω')
  const resistor = kind === 'resistor'
  const label = resistor ? 'Resistance' : 'Voltage'
  const presets = resistor ? [220, 290, 1000, 10000] : [1.5, 3, 5, 9]
  const amount = Number(draft) * resistanceUnits[unit]
  const valid = draft.trim() !== '' && Number.isFinite(amount) && (!resistor || amount > 0)

  function apply(next: number) {
    if (next !== value) onValue(next)
    else {
      setDraft(String(value))
      setUnit('Ω')
    }
  }

  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) apply(amount)
      }}
    >
      <div className={styles.inputRow}>
        <label>
          {label}
          <input
            aria-label={label}
            type="number"
            step="any"
            value={draft}
            aria-invalid={!valid}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        {resistor ? (
          <select
            aria-label="Resistance unit"
            value={unit}
            onChange={(event) => setUnit(event.target.value as ResistanceUnit)}
          >
            {Object.keys(resistanceUnits).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        ) : (
          <span>V</span>
        )}
        <button type="submit" aria-label="Apply value" title="Apply value" disabled={!valid}>
          <Check size={15} />
        </button>
      </div>
      {!valid && (
        <p role="alert">{resistor ? 'Enter a resistance greater than zero.' : 'Enter a voltage.'}</p>
      )}
      <div className={styles.presets}>
        {presets.map((preset) => (
          <button type="button" key={preset} aria-pressed={preset === value} onClick={() => apply(preset)}>
            {resistor ? (preset >= 1000 ? preset / 1000 + ' kΩ' : preset + ' Ω') : preset + ' V'}
          </button>
        ))}
      </div>
    </form>
  )
}

function reading(value: number | null | undefined, unit: string) {
  if (value == null || !Number.isFinite(value)) return '—'
  const magnitude = Math.abs(value)
  const [factor, prefix] =
    magnitude === 0 || magnitude >= 1
      ? [1, '']
      : magnitude >= 1e-3
        ? [1e3, 'm']
        : magnitude >= 1e-6
          ? [1e6, 'µ']
          : [1e9, 'n']
  return Number((value * factor).toPrecision(4)) + ' ' + prefix + unit
}

function Summary({ counts }: Pick<InspectorProps, 'counts'>) {
  const parts =
    (counts?.device ?? 0) +
    (counts?.battery ?? 0) +
    (counts?.resistor ?? 0) +
    (counts?.led ?? 0) +
    (counts?.switch ?? 0)
  return (
    <>
      {counts && (
        <dl className={styles.metrics}>
          <div>
            <dt>Components</dt>
            <dd>{parts}</dd>
          </div>
          <div>
            <dt>Wires</dt>
            <dd>{counts.wire ?? 0}</dd>
          </div>
        </dl>
      )}
      <p>Select a component to edit its properties and view electrical readings.</p>
    </>
  )
}

function Selected({
  selection,
  onParams,
  onValue,
  onToggle,
  onWireColor,
  onRotate,
  onMove,
  onDelete,
}: InspectorProps & { selection: PartSelection }) {
  const { device, kind, color, id, holes, value, closed, voltage, current, diagnostic } = selection
  const canRotate = kind !== 'wire' && kind !== 'battery'
  return (
    <>
      <div className={styles.selected}>
        {!device && <Thumbnail kind={kind} color={color} />}
        <div>
          <strong>
            {device
              ? (device.variant ?? registry[device.model].name)
              : kind !== 'device' && library[kind].name}
          </strong>
          {holes?.length ? (
            <small>
              {device
                ? registry[device.model].pins
                    .map(({ key, label }, i) => (device.labels?.[key] ?? label) + ' ' + holes[i])
                    .join(' · ')
                : holes.join(' → ')}
            </small>
          ) : null}
        </div>
        <span title={id}>{id}</span>
      </div>
      {device && onParams && (
        <form
          className={styles.editor}
          key={id + JSON.stringify(device.params)}
          onSubmit={(event) => {
            event.preventDefault()
            const params = readParams(new FormData(event.currentTarget), device.model)
            if (validParams(device.model, params)) onParams(params)
            else event.currentTarget.reportValidity()
          }}
        >
          <Parameters preset={device} />
          <button type="submit" className={styles.apply}>
            Apply parameters
          </button>
        </form>
      )}
      {(kind === 'resistor' || kind === 'battery') && value != null && (
        <ValueEditor key={id + ':' + value} kind={kind} value={value} onValue={onValue} />
      )}
      {kind === 'switch' && (
        <button
          className={styles.toggle}
          type="button"
          aria-label="Toggle switch"
          aria-pressed={closed}
          onClick={onToggle}
        >
          {closed ? 'Closed' : 'Open'}
          <span />
        </button>
      )}
      {kind === 'led' && <p>Red LED · {value ?? 2} V · Anode → Cathode</p>}
      {kind === 'wire' && <Swatches color={color ?? ''} onChange={onWireColor} />}
      {kind !== 'wire' && (
        <dl className={styles.metrics}>
          <div>
            <dt>{device ? 'Pins 1–2 · DC' : 'Voltage'}</dt>
            <dd>{reading(voltage, 'V')}</dd>
          </div>
          <div>
            <dt>Current</dt>
            <dd>{reading(current, 'A')}</dd>
          </div>
        </dl>
      )}
      {diagnostic && (
        <p role="alert">
          <TriangleAlert size={14} />
          {diagnostic}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={onMove}>
          <Move size={14} />
          Move
        </button>
        {canRotate && (
          <button type="button" onClick={onRotate}>
            <RotateCw size={14} />
            Rotate
          </button>
        )}
        <button type="button" onClick={onDelete}>
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </>
  )
}

export function Inspector(props: InspectorProps) {
  return (
    <section className={styles.inspector} aria-label="Inspector">
      <h2>
        <SlidersHorizontal size={16} />
        Inspector
      </h2>
      {props.selection ? (
        <Selected {...props} selection={props.selection} />
      ) : (
        <Summary counts={props.counts} />
      )}
    </section>
  )
}
