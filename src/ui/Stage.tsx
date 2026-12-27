import { registry } from '../registry'
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Box,
  Cable,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CornerDownRight,
  Focus,
  Maximize,
  Minus,
  MousePointer2,
  Move,
  Plus,
  RotateCw,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react'
import { HolePicker, adjacentHole } from '../accessibility'
import { findPart, preview, type Lab, type LabState } from '../lab/state'
import type { CameraCommand } from '../scene/workbench'
import styles from '../App.module.css'
import cameraStyles from '../scene/workbench/Camera.module.css'

const Viewport = lazy(() => import('../scene/Viewport').then((m) => ({ default: m.Viewport })))

function hasWebGL() {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

function guidance(state: LabState) {
  const moving = findPart(state.history.document, state.selection)
  const what = state.tool === 'move' && moving ? ('kind' in moving ? moving.kind : 'wire') : state.tool
  switch (what) {
    case 'wire':
      return state.anchor ? 'Choose the other end of the wire' : 'Choose the first wire socket'
    case 'battery':
      return state.anchor ? 'Connect the black (−) lead' : 'Connect the red (+) lead'
    case 'series':
      return 'Choose a component pin to insert the meter'
    case 'probe':
      return 'Place the ' + state.probe + ' probe on a socket'
    case 'bend':
      return 'Choose a socket to route the wire above'
    case 'device': {
      const model = state.preset?.model ?? (moving && 'model' in moving ? moving.model : null)
      return model
        ? 'Place ' + registry[model].name + ' · ' + registry[model].pins[0]!.label + ' first · R to rotate'
        : ''
    }
    case 'led':
      return 'Choose the anode (+) socket · R to rotate'
    case 'resistor':
    case 'switch':
      return 'Place ' + what + ' · R to rotate'
    default:
      return ''
  }
}

class ViewportBoundary extends Component<{ children: ReactNode }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    if (this.state.failed) return <Fallback />
    return this.props.children
  }
}

function Fallback() {
  return (
    <p className={styles.unavailable}>
      3D view unavailable. Enable WebGL 2 and hardware acceleration, then reload. The socket picker and
      meter remain available.
    </p>
  )
}

function ToolButton({
  label,
  icon: Icon,
  action,
  disabled,
  active,
  hint,
}: {
  label: string
  icon: LucideIcon
  action: () => void
  disabled?: boolean
  active?: boolean
  hint?: string
}) {
  return (
    <button
      aria-label={label}
      title={hint ?? label}
      disabled={disabled}
      aria-pressed={active}
      type="button"
      onClick={action}
    >
      <Icon size={17} strokeWidth={1.8} />
    </button>
  )
}

export function Stage({ lab, state }: { lab: Lab; state: LabState }) {
  const [available] = useState(hasWebGL)
  const [hover, setHover] = useState<string | null>(null)
  const [camera, setCamera] = useState<CameraCommand>({ type: 'fit', id: 0 })
  const [zoom, setZoom] = useState(1)
  const { tool, selection, notice, history } = state
  const action = (type: CameraCommand['type']) => setCamera((old) => ({ type, id: old.id + 1 }))
  const candidate = hover === state.anchor ? null : preview(state, hover)
  const prompt = guidance(state)
  const message = notice?.text ?? candidate?.error ?? prompt
  const selected = findPart(history.document, selection)
  const canRotate =
    tool === 'select' || tool === 'move'
      ? selected && 'kind' in selected
      : ['battery', 'resistor', 'switch', 'led', 'device'].includes(tool)

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(
      () => {
        if (lab.store.getState().notice === notice) lab.store.setState({ notice: null })
      },
      notice.error ? 4500 : 2400,
    )
    return () => window.clearTimeout(timeout)
  }, [notice, lab])

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      if (e.key.toLowerCase() === 't') action('top')
      if (e.key.toLowerCase() === 'f') action('fit')
      if (e.key === '+' || e.key === '=') action('zoom-in')
      if (e.key === '-') action('zoom-out')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])

  return (
    <>
      <div
        role="application"
        aria-label="3D workbench"
        tabIndex={0}
        aria-describedby="board-navigation-help"
        className={styles.canvas}
        data-tool={tool}
        onKeyDown={(e) => {
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            setHover(adjacentHole(hover, e.key))
          } else if (e.key === 'Enter' && hover) lab.choose(hover)
        }}
      >
        {!available ? (
          <Fallback />
        ) : (
          <ViewportBoundary>
            <Suspense fallback={<div className={styles.unavailable}>Preparing the workbench…</div>}>
              <Viewport
                lab={lab}
                state={state}
                camera={camera}
                onZoom={setZoom}
                hovered={hover}
                onHover={setHover}
                preview={candidate}
              />
            </Suspense>
          </ViewportBoundary>
        )}
      </div>
      <div role="toolbar" aria-label="Editing tools" className={styles.tools}>
        <ToolButton
          icon={MousePointer2}
          label="Select"
          active={tool === 'select'}
          action={() => lab.pick('select')}
        />
        <ToolButton
          icon={Cable}
          label="Wire tool"
          hint="Wire (W)"
          active={tool === 'wire'}
          action={() => lab.pick('wire')}
        />
        <i />
        <ToolButton
          icon={Move}
          label="Move selection"
          active={tool === 'move'}
          action={lab.move}
          disabled={!selection}
        />
        <ToolButton
          icon={RotateCw}
          label="Rotate selection"
          hint="Rotate (R)"
          action={lab.rotate}
          disabled={!canRotate}
        />
        <ToolButton icon={Trash2} label="Remove selection" action={lab.remove} disabled={!selection} />
      </div>
      <div className={styles.views} role="toolbar" aria-label="Camera views">
        <select
          aria-label="Camera preset"
          className={cameraStyles.preset}
          value=""
          onChange={(event) => {
            action(event.target.value as CameraCommand['type'])
            event.target.blur()
          }}
        >
          <option value="" disabled>
            Views
          </option>
          <option value="perspective">Perspective</option>
          <option value="front">Front</option>
          <option value="side">Side</option>
          <option value="rear">Rear</option>
          <option value="top">Top</option>
        </select>
        <button
          aria-label="Top view"
          className={styles.viewName}
          onClick={() => action('top')}
          title="Top view (T)"
        >
          <Box size={16} /> <span className={cameraStyles.label}>Top view</span>
        </button>
        <i />
        <ToolButton
          icon={Focus}
          label="Focus selection"
          disabled={!selected}
          action={() => action('focus')}
        />
        <ToolButton icon={Maximize} label="Fit board" hint="Fit board (F)" action={() => action('fit')} />
      </div>
      <div className={styles.zoom}>
        <ToolButton icon={Minus} label="Zoom out" action={() => action('zoom-out')} />
        <button onClick={() => action('fit')} className={styles.percent} title="Reset camera">
          {Math.round(zoom * 100)}%
        </button>
        <ToolButton icon={Plus} label="Zoom in" action={() => action('zoom-in')} />
        <i />
        <ToolButton icon={ChevronLeft} label="Orbit left" action={() => action('orbit-left')} />
        <ToolButton icon={ChevronRight} label="Orbit right" action={() => action('orbit-right')} />
      </div>
      {message && (
        <div className={styles.toast} data-error={!!notice?.error || !!candidate?.error}>
          {notice?.error || candidate?.error ? <CircleAlert size={16} /> : <CornerDownRight size={16} />}
          <span>{message}</span>
          {tool !== 'select' && (
            <button onClick={lab.cancel} aria-label="Cancel tool">
              <X size={16} />
            </button>
          )}
        </div>
      )}
      <HolePicker
        document={history.document}
        focused={hover}
        onFocusHole={setHover}
        onChoose={(id) => {
          setHover(id)
          lab.choose(id)
        }}
        message={message}
      />
    </>
  )
}

export function Help({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const current = dialog.current!
    current.showModal()
    return () => current.close()
  }, [])
  return (
    <dialog className={styles.help} ref={dialog} onCancel={onClose} aria-label="Workbench guide">
      <header>
        <h2>Workbench guide</h2>
        <button onClick={onClose} aria-label="Close help">
          <X size={18} />
        </button>
      </header>
      <p>
        Try the switch on the starter board, or use Projects → New circuit to start with an empty board.
      </p>
      <h3>Build a circuit</h3>
      <p>
        Pick a component, then click a socket. The highlighted holes are connected. A–E and F–J are separate
        strips. Both power rails split in the middle. Connect wires and battery leads with two clicks,
        positive first.
      </p>
      <h3>Take measurements</h3>
      <p>
        Select a red or black probe, then click a socket. Measure voltage across a component. For current,
        open a path and bridge it with the probes or select a component and insert in series. Disconnect
        batteries and LEDs for resistance.
      </p>
      <h3>Controls</h3>
      <p>
        Drag with Select or right-drag with any tool to orbit. Middle-drag to pan, scroll to zoom, and use
        Views for preset angles. Use Focus selection for a close-up. Focus the board and use arrow keys and
        Enter, or type a socket like B12 in the picker.
      </p>
      <div className={styles.keys}>
        {[
          ['R', 'Rotate'],
          ['W', 'Wire'],
          ['Esc', 'Cancel'],
          ['Del', 'Remove'],
          ['T', 'Top view'],
          ['F', 'Fit board'],
          ['Ctrl / ⌘ Z', 'Undo'],
          ['Ctrl / ⌘ S', 'Save'],
        ].map(([key, name]) => (
          <span key={key}>
            <kbd>{key}</kbd>
            {name}
          </span>
        ))}
      </div>
    </dialog>
  )
}
