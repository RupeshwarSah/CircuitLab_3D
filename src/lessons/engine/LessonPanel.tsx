import { useState } from 'react'
import { ArrowRight, CheckCheck, CircleCheck, Info, Lightbulb, RotateCcw, X } from 'lucide-react'
import type { ExperimentContext, ExperimentDefinition, ExperimentProgress } from '../contracts'
import { evaluateProgress } from './progress'
import styles from './lessons.module.css'

interface LessonProps {
  experiment: ExperimentDefinition
  progress: ExperimentProgress
  context: ExperimentContext
  onProgress: (progress: ExperimentProgress) => void
  onReset: () => void
  onExit: () => void
}

function Hints({ hints }: { hints: readonly string[] }) {
  const [count, setCount] = useState(0)
  if (!hints.length) return null
  const exhausted = count === hints.length
  return (
    <>
      <button
        type="button"
        className={styles.hintToggle}
        aria-expanded={count > 0}
        onClick={() => setCount(exhausted ? 0 : count + 1)}
      >
        <Lightbulb size={14} />
        {exhausted ? 'Hide hints' : count ? 'Next hint' : 'Show hint'}
      </button>
      {count > 0 && (
        <ol className={styles.hints} aria-live="polite" aria-label="Hints">
          {hints.slice(0, count).map((hint, index) => <li key={index}>{hint}</li>)}
        </ol>
      )}
    </>
  )
}

export function LessonPanel({ experiment, progress, context, onProgress, onReset, onExit }: LessonProps) {
  const current = evaluateProgress(experiment, progress, context)
  const total = experiment.steps.length
  const done = progress.completedStepIds.length
  const lastStep = done + 1 === total
  return (
    <section className={styles.panel} aria-label="Guided experiment">
      <div className={styles.header}>
        <h2>{experiment.title}</h2>
        <button className={styles.icon} type="button" aria-label="Reset experiment" title="Reset experiment" onClick={onReset}>
          <RotateCcw size={15} />
        </button>
        <button className={styles.icon} type="button" aria-label="Exit experiment" title="Exit experiment" onClick={onExit}>
          <X size={16} />
        </button>
      </div>
      {current.status === 'incompatible' && (
        <p role="alert">Saved progress does not match this experiment. Reset to start again.</p>
      )}
      {current.status === 'finished' && (
        <>
          <p role="status" className={styles.success}>
            <CheckCheck size={17} /> Experiment complete
          </p>
          <button className={styles.action} type="button" onClick={onExit}>
            Back to workbench <ArrowRight size={15} />
          </button>
        </>
      )}
      {current.status === 'active' && (
        <>
          <div className={styles.step}>
            Step {done + 1} of {total}
            <div className={styles.segments} aria-hidden="true">
              {experiment.steps.map((step, index) => (
                <span key={step.id} className={index <= done ? styles.lit : undefined} />
              ))}
            </div>
          </div>
          <p className={styles.objective} aria-live="polite">{current.step.objective}</p>
          <p role="status" className={current.next ? styles.success : styles.feedback}>
            {current.next ? <CircleCheck size={15} /> : <Info size={15} />}
            {current.feedback}
          </p>
          <div className={styles.actions}>
            <Hints key={current.step.id} hints={current.step.hints} />
            <button
              className={styles.action}
              type="button"
              disabled={!current.next}
              onClick={() => current.next && onProgress(current.next)}
            >
              {lastStep ? 'Finish experiment' : 'Next step'}
              {!lastStep && <ArrowRight size={14} />}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
