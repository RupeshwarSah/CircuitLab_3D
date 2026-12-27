import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  ChevronDown,
  CircleHelp,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react'
import styles from './Shell.module.css'

const simulationLabels = {
  ready: 'DC simulation',
  pending: 'Solving DC',
  warning: 'DC warning',
  error: 'DC fault',
}

export interface ShellProps {
  projectName: string
  saveStatus: string
  simulationStatus?: keyof typeof simulationLabels
  status: ReactNode
  left: ReactNode
  right: ReactNode
  children: ReactNode
  /** Increment to reveal a new inspector, experiment or meter on compact screens. */
  revealRight?: number
  canUndo: boolean
  canRedo: boolean
  onProject: (event: MouseEvent<HTMLButtonElement>) => void
  onUndo: () => void
  onRedo: () => void
  onExperiments: () => void
  onSave: () => void
  onScope?: () => void
  onHelp: () => void
}

function Brand() {
  return (
    <h1 className={styles.brand}>
      <svg width="31" height="32" viewBox="0 0 32 34" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 9 16 3 3 10.5v13L16 31l10-6" />
          <path d="M16 11 10 14.5v5l6 3.5 10-6" />
        </g>
        <g fill="currentColor">
          <circle cx="26" cy="9" r="3.1" />
          <circle cx="26" cy="25" r="3.1" />
          <circle cx="26" cy="17" r="3.1" />
        </g>
      </svg>
      <span>
        CircuitLab <strong>3D</strong>
      </span>
    </h1>
  )
}

function CameraHints() {
  return (
    <ul className={styles.hints} aria-label="Camera controls">
      <li>
        <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
          <rect x="2" y="1" width="10" height="14" rx="5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M7 1a5 5 0 0 1 5 5v1H7z" fill="currentColor" />
        </svg>
        Right drag <span>Orbit</span>
      </li>
      <li>
        <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
          <rect x="2" y="1" width="10" height="14" rx="5" stroke="currentColor" strokeWidth="1.3" />
          <rect x="5.6" y="3" width="2.8" height="5" rx="1.4" fill="currentColor" />
        </svg>
        Middle drag <span>Pan</span>
      </li>
      <li>
        <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
          <path
            d="M4 5 7 2l3 3M7 2v12m-3-3 3 3 3-3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Scroll <span>Zoom</span>
      </li>
    </ul>
  )
}

type Drawer = 'left' | 'right'

export function Shell({
  projectName,
  saveStatus,
  simulationStatus = 'ready',
  status,
  left,
  right,
  children,
  revealRight = 0,
  canUndo,
  canRedo,
  onProject,
  onUndo,
  onRedo,
  onExperiments,
  onSave,
  onScope,
  onHelp,
}: ShellProps) {
  const id = useId()
  const [choice, setChoice] = useState<{ side: Drawer | null; revision: number }>({
    side: null,
    revision: revealRight,
  })
  // A new task takes precedence over the user's previous drawer choice without
  // stealing focus from a selection made on the board.
  const drawer = choice.revision === revealRight ? choice.side : 'right'
  const leftPanel = useRef<HTMLElement>(null)
  const rightPanel = useRef<HTMLElement>(null)
  const leftToggle = useRef<HTMLButtonElement>(null)
  const rightToggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (drawer && drawer === choice.side && choice.revision === revealRight) {
      const panel = drawer === 'left' ? leftPanel : rightPanel
      panel.current?.focus({ preventScroll: true })
    }
  }, [choice, drawer, revealRight])

  function toggle(side: Drawer) {
    setChoice({ side: drawer === side ? null : side, revision: revealRight })
  }

  function closeDrawer(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || !drawer || window.innerWidth >= 1200) return
    event.stopPropagation()
    const trigger = drawer === 'left' ? leftToggle : rightToggle
    setChoice({ side: null, revision: revealRight })
    trigger.current?.focus()
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <Brand />
        <div className={styles.drawers} onKeyDown={closeDrawer}>
          <button
            type="button"
            ref={leftToggle}
            title="Parts"
            aria-label="Parts"
            aria-controls={id + '-parts'}
            aria-expanded={drawer === 'left'}
            onClick={() => toggle('left')}
          >
            <PanelLeft size={18} />
          </button>
          <button
            type="button"
            ref={rightToggle}
            title="Instruments and inspector"
            aria-label="Instruments and inspector"
            aria-controls={id + '-instruments'}
            aria-expanded={drawer === 'right'}
            onClick={() => toggle('right')}
          >
            <PanelRight size={18} />
          </button>
        </div>
        <button
          type="button"
          className={styles.project}
          aria-label="Projects"
          aria-describedby={`${id}-project ${id}-saved`}
          title={projectName}
          onClick={onProject}
        >
          <span className={styles.projectText}>
            <span id={id + '-project'}>{projectName}</span>
            <small id={id + '-saved'}>{saveStatus}</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className={styles.history}>
          <button
            type="button"
            aria-label="Undo"
            title="Undo (Ctrl/⌘ Z)"
            disabled={!canUndo}
            aria-keyshortcuts="Control+z Meta+z"
            onClick={onUndo}
          >
            <Undo2 size={18} />
          </button>
          <button
            type="button"
            aria-label="Redo"
            title="Redo (Ctrl/⌘ Shift Z)"
            disabled={!canRedo}
            aria-keyshortcuts="Control+Shift+z Meta+Shift+z"
            onClick={onRedo}
          >
            <Redo2 size={18} />
          </button>
        </div>
        <div className={styles.actions}>
          {onScope && (
            <button
              type="button"
              aria-label="Oscilloscope"
              title="Oscilloscope, AC sweep and logic analyzer"
              className={styles.scope}
              onClick={onScope}
            >
              <Activity size={18} />
              <span>Oscilloscope</span>
            </button>
          )}
          <button
            type="button"
            className={styles.experiments}
            onClick={onExperiments}
            aria-label="Experiments"
            title="Experiments"
          >
            <BookOpen size={17} />
            <span>Experiments</span>
          </button>
          <button type="button" className={styles.save} onClick={onSave} aria-label="Save" title="Save">
            <Save size={16} />
            <span>Save</span>
          </button>
          <button type="button" onClick={onHelp} aria-label="Help" title="Help">
            <CircleHelp size={19} />
          </button>
        </div>
      </header>

      <div className={styles.workspace} data-drawer={drawer}>
        <aside
          ref={leftPanel}
          tabIndex={-1}
          aria-label="Parts"
          id={id + '-parts'}
          className={styles.left}
          onKeyDown={closeDrawer}
        >
          {left}
        </aside>
        <div className={styles.viewport}>{children}</div>
        <aside
          ref={rightPanel}
          tabIndex={-1}
          aria-label="Instruments and inspector"
          id={id + '-instruments'}
          className={styles.right}
          onKeyDown={closeDrawer}
        >
          {right}
        </aside>
      </div>

      <footer className={styles.footer}>
        <div className={styles.status} role="status">
          <span className={styles.simulation} data-state={simulationStatus}>
            {simulationLabels[simulationStatus]}
          </span>
          <div className={styles.details} title={typeof status === 'string' ? status : undefined}>
            {status}
          </div>
        </div>
        <CameraHints />
      </footer>
    </main>
  )
}
