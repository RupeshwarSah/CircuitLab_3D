import { registry } from '../registry'
import { ChevronRight, Activity } from 'lucide-react'
import type { Component } from '../contracts'
import { branchCurrent, type Analysis } from '../lab/analysis'
import { holes } from '../lab/state'
import styles from '../App.module.css'

function label(part: Component) {
  switch (part.kind) {
    case 'device':
      return part.variant ?? registry[part.model].name
    case 'battery':
      return part.voltageVolts + ' V battery'
    case 'switch':
      return 'Switch'
    case 'led':
      return 'Red LED'
    case 'resistor':
      return (
        (part.resistanceOhms >= 1000 ? part.resistanceOhms / 1000 + ' k' : part.resistanceOhms + ' ') + 'Ω'
      )
  }
}

// Compact, directly selectable summary for users who cannot pick a small part in 3D.
export function Readings({ analysis, onChoose }: { analysis: Analysis; onChoose: (id: string) => void }) {
  if (!analysis.document.components.length) return null
  return (
    <section className={styles.live} aria-label="Live readings">
      <h3>
        <Activity size={15} />
        Live readings
      </h3>
      {analysis.document.components.map((part) => {
        const current = branchCurrent(analysis.simulation, part.id)
        const reading =
          part.kind === 'switch'
            ? part.closed
              ? 'Closed'
              : 'Open'
            : current == null
              ? '—'
              : Math.abs(current) < 1e-8
                ? '0 A'
                : Math.abs(current) >= 1
                  ? Number(current.toPrecision(3)) + ' A'
                  : Number((current * 1000).toPrecision(3)) + ' mA'
        return (
          <button
            type="button"
            key={part.id}
            aria-label={'Inspect ' + part.id}
            onClick={() => onChoose(holes(part)[0]!)}
          >
            <span>{part.id}</span>
            <strong>{label(part)}</strong>
            <em data-on={part.kind === 'led' && current !== null && current > 1e-8}>{reading}</em>
            <ChevronRight size={13} />
          </button>
        )
      })}
    </section>
  )
}
