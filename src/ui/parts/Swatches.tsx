import { Check } from 'lucide-react'
import { WIRE_COLORS } from './library'
import styles from './Parts.module.css'

interface SwatchProps {
  color: string
  onChange: (color: string) => void
}

export function Swatches({ color, onChange }: SwatchProps) {
  return (
    <div className={styles.swatches} role="group" aria-label="Wire color">
      {Object.entries(WIRE_COLORS).map(([name, hex]) => {
        const selected = color.toLowerCase() === hex
        return (
          <button key={hex} type="button" title={name} aria-label={name}
            aria-pressed={selected} onClick={() => onChange(hex)}>
            <span style={{ backgroundColor: hex, color: name === 'Black' ? 'white' : '#101417' }}>
              {selected && <Check size={12} strokeWidth={3} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
