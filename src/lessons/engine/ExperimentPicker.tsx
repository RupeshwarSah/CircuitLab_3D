import { useEffect, useId, useRef } from 'react'
import {
  ChevronRight,
  CircuitBoard,
  FlaskConical,
  Gauge,
  Lightbulb,
  Omega,
  ToggleRight,
  X,
  type LucideIcon,
} from 'lucide-react'
import { experiments } from '../content'
import type { ExperimentDefinition } from '../contracts'
import styles from './lessons.module.css'

const previews: Record<string, { icon: LucideIcon; text: string }> = {
  continuity: { icon: CircuitBoard, text: 'Map connected holes and bridge the center trench.' },
  resistance: { icon: Omega, text: 'Compare two resistors in series and in parallel.' },
  divider: { icon: Gauge, text: 'Find the midpoint voltage of a 5 V divider.' },
  switch: { icon: ToggleRight, text: 'Measure current as a switch opens and closes.' },
  led: { icon: Lightbulb, text: 'Fix a reversed LED and check its current.' },
}

interface PickerProps {
  onGallery?: () => void
  count?: number
  onStart: (experiment: ExperimentDefinition) => void
  onClose: () => void
}

export function ExperimentPicker({ onStart, onClose, onGallery, count }: PickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={styles.picker}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={styles.sheet}>
        <div className={styles.header}>
          <h2 id={titleId}>Guided experiments</h2>
          <button type="button" className={styles.icon} aria-label="Close experiments" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p>Choose a starter circuit and follow the steps with your multimeter.</p>
        <div className={styles.options}>
          {onGallery && (
            <button
              type="button"
              className={styles.option}
              onClick={onGallery}
              aria-label="Browse project gallery"
            >
              <span className={styles.symbol}>
                <FlaskConical size={21} />
              </span>
              <span className={styles.description}>
                <strong>Project gallery</strong>
                <span>Build filters, amplifiers, timers and digital circuits.</span>
              </span>
              <small>{count} labs</small>
              <ChevronRight size={16} />
            </button>
          )}
          {experiments.map((experiment) => {
            const { id, title, steps } = experiment
            const preview = previews[id]
            const Icon = preview?.icon ?? FlaskConical
            const descriptionId = `${titleId}-${id}`
            return (
              <button
                type="button"
                className={styles.option}
                key={id}
                aria-label={title}
                aria-describedby={descriptionId}
                onClick={() => onStart(experiment)}
              >
                <span className={styles.symbol}>
                  <Icon size={21} />
                </span>
                <span className={styles.description}>
                  <strong>{title}</strong>
                  <span id={descriptionId}>{preview?.text ?? steps[0]?.objective}</span>
                </span>
                <small>
                  {steps.length} {steps.length === 1 ? 'step' : 'steps'}
                </small>
                <ChevronRight size={16} />
              </button>
            )
          })}
        </div>
      </div>
    </dialog>
  )
}
