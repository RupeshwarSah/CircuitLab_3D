import { insertCircuit } from '../editor/insert'
import { registry, type Preset } from '../registry'
import { createStore } from 'zustand/vanilla'
import type {
  CircuitDocument,
  Component,
  EditorCommand,
  ExperimentProgress,
  MeterState,
  PinRef,
  Wire,
} from '../contracts'
import { board, holeById } from '../board'
import { applyEdit, commit, createHistory, redo, undo, type History } from '../editor'
import { placement, rotateComponent, type PlacementInput } from '../interaction'
import { demo } from '../demo'
import { analyze, type Analysis } from './analysis'

export type Part = Component | Wire
export type PartKind = Component['kind'] | 'wire'
export type Tool = PlacementInput['tool'] | 'select' | 'series' | 'probe' | 'bend'
type Probe = 'red' | 'black'
interface State {
  scopeSetup: { id: number; frequency: number | null; seconds: number | null; scale: number } | null
  scopeOpen: boolean
  scopeProbes: readonly (string | null)[]
  preset: Preset | null
  history: History
  analysis: Analysis
  progress: ExperimentProgress | null
  selection: string | null
  tool: Tool
  anchor: string | null
  probe: Probe | null
  rotation: Component['rotationDeg']
  wireColor: string
  notice: { text: string; error: boolean } | null
  generation: number
  revealRight: number
}

export function holes(part: Part) {
  if (!('kind' in part)) return [part.start, part.end]
  const pins: Readonly<Record<string, string>> = part.pins
  return registry[part.kind === 'device' ? part.model : part.kind].pins.map((pin) => pins[pin.key]!)
}

export function findPart(document: CircuitDocument, id: string | null) {
  return (
    document.components.find((part) => part.id === id) ??
    document.wires.find((wire) => wire.id === id) ??
    null
  )
}

export function pinFor(part: Component, hole?: string | null): PinRef {
  const keys = registry[part.kind === 'device' ? part.model : part.kind].pins.map((pin) => pin.key)
  const index = hole ? holes(part).indexOf(hole) : 0
  return { componentId: part.id, pin: keys[Math.max(0, index)]! }
}

const idle = { preset: null, tool: 'select', anchor: null, probe: null, rotation: 0 } as const
const emptyMeter = (mode: MeterState['mode']): MeterState => ({
  mode,
  connection: 'probes',
  red: null,
  black: null,
})

export function preview(state: State, hole: string | null) {
  const {
    tool,
    history: { document },
    rotation,
    anchor,
    wireColor,
    selection,
  } = state
  if (!hole || tool === 'select' || tool === 'series' || tool === 'probe' || tool === 'bend') return null
  let seq = 1
  const prefix =
    tool === 'move'
      ? ''
      : tool === 'wire'
        ? 'W'
        : tool === 'device'
          ? state.preset
            ? registry[state.preset.model].prefix
            : 'U'
          : registry[tool].prefix
  while (findPart(document, prefix + seq)) seq++
  return placement({
    preset: state.preset,
    document,
    tool,
    hole,
    rotation,
    anchor,
    color: wireColor,
    moving: tool === 'move' ? findPart(document, selection) : null,
    id: prefix + seq,
  })
}

function startup(document: CircuitDocument, previous?: Analysis): State {
  const meter: MeterState =
    document === demo
      ? { mode: 'voltage', connection: 'probes', red: 'I50', black: 'I51' }
      : emptyMeter('voltage')
  return {
    ...idle,
    scopeProbes: [null, null, null, null],
    scopeOpen: false,
    scopeSetup: null,
    history: createHistory(document),
    analysis: analyze(document, meter, previous),
    progress: null,
    selection: null,
    wireColor: '#f15d57',
    notice: null,
    generation: 0,
    revealRight: 0,
  }
}

export function createLab(initial: CircuitDocument = demo) {
  const store = createStore<State>(() => startup(initial))
  const { getState: get, setState: set } = store
  function notify(text: string, error = false) {
    set({ notice: { text, error } })
  }
  function cancel() {
    set({ ...idle, notice: null })
  }
  function replace(document: CircuitDocument, progress: ExperimentProgress | null) {
    const state = get()
    const next = startup(document, state.analysis)
    set({
      ...next,
      progress,
      wireColor: state.wireColor,
      generation: state.generation + 1,
      revealRight: state.revealRight + Number(!!progress),
      history: createHistory(document, state.history.revision + 1),
    })
  }

  function transition(history: History, selection = get().selection) {
    const state = get()
    const { meter } = state.analysis
    const target =
      meter.connection === 'insertion' && !findPart(history.document, meter.pin.componentId)
        ? emptyMeter('current')
        : meter
    set({
      ...idle,
      history,
      notice: null,
      selection: findPart(history.document, selection)?.id ?? null,
      analysis: analyze(
        history.document,
        target,
        state.analysis,
        history.revision !== state.history.revision,
      ),
    })
  }

  function edit(command: EditorCommand) {
    const { history, analysis } = get()
    const result = applyEdit(history.document, board, command)
    if (result.status === 'rejected') {
      notify(result.reason, true)
      return
    }
    const id =
      command.kind === 'putComponent'
        ? command.component.id
        : command.kind === 'putWire'
          ? command.wire.id
          : null
    transition(commit(history, result), id)
    if (command.kind === 'putWire' && result.electrical) {
      const { start, end } = command.wire
      if (
        analysis.netlist.netByHole[start] === analysis.netlist.netByHole[end] &&
        !findPart(history.document, command.wire.id)
      )
        notify('These sockets are already connected.')
    }
  }

  function selected() {
    return findPart(get().history.document, get().selection)
  }
  function pick(kind: PartKind | 'select') {
    set({ ...idle, tool: kind, notice: null, selection: null })
  }
  function pickDevice(preset: Preset) {
    const { model } = preset
    const tool =
      model === 'battery' || model === 'switch' || model === 'resistor' || model === 'led'
        ? model
        : 'device'
    set({ ...idle, tool, preset, notice: null, selection: null })
  }
  function params(params: Record<string, number>) {
    const part = selected()
    if (part && 'kind' in part && part.kind === 'device')
      edit({ kind: 'putComponent', component: { ...part, params } })
  }
  function move() {
    const part = selected()
    if (part) set({ ...idle, tool: 'move', rotation: 'kind' in part ? part.rotationDeg : 0 })
  }
  function remove() {
    const item = selected()
    if (item) edit({ kind: 'kind' in item ? 'removeComponent' : 'removeWire', id: item.id })
  }
  function rotate() {
    const state = get()
    if (
      state.tool === 'move' ||
      state.tool === 'device' ||
      state.tool === 'resistor' ||
      state.tool === 'led' ||
      state.tool === 'switch' ||
      state.tool === 'battery'
    ) {
      set({ rotation: ((state.rotation + 90) % 360) as State['rotation'] })
      return
    }
    const part = selected()
    if (!part || !('kind' in part) || state.tool !== 'select') return
    const rotated = rotateComponent(part, state.history.document)
    if (rotated.error) notify(rotated.error, true)
    else if (rotated.command) edit(rotated.command)
  }
  function toggle(part = selected()) {
    if (part && 'kind' in part && part.kind === 'switch') {
      edit({ kind: 'putComponent', component: { ...part, closed: !part.closed } })
    }
  }
  function value(value: number) {
    const part = selected()
    if (!part || !('kind' in part)) return
    if (part.kind === 'resistor')
      edit({ kind: 'putComponent', component: { ...part, resistanceOhms: value } })
    if (part.kind === 'battery') edit({ kind: 'putComponent', component: { ...part, voltageVolts: value } })
  }
  function wireColor(color: string) {
    const part = selected()
    if (part && !('kind' in part)) edit({ kind: 'putWire', wire: { ...part, color } })
    set({ wireColor: color })
  }
  function setMeter(meter: MeterState, probe: Probe | null = null) {
    const { analysis, history } = get()
    set({
      ...idle,
      probe,
      tool: probe ? 'probe' : 'select',
      notice: null,
      analysis: analyze(history.document, meter, analysis, false),
    })
  }
  function startProbe(probe: Probe) {
    const { meter } = get().analysis
    setMeter(meter.connection === 'insertion' ? emptyMeter(meter.mode) : meter, probe)
  }
  function changeMode(mode: MeterState['mode']) {
    const { meter } = get().analysis
    if (mode === meter.mode) return
    // Never turn voltage probes already across a supply into a short.
    if (meter.connection === 'probes' && mode !== 'current' && meter.mode !== 'current') {
      setMeter({ ...meter, mode }, meter.red === null ? 'red' : null)
    } else setMeter(emptyMeter(mode), mode === 'current' ? null : 'red')
  }
  function insert(part = selected(), hole?: string | null) {
    if (!part || !('kind' in part)) {
      set({ ...idle, tool: 'series' })
      return
    }
    setMeter({ mode: 'current', connection: 'insertion', pin: pinFor(part, hole) })
  }
  function swap() {
    const { meter } = get().analysis
    if (meter.connection === 'probes') setMeter({ ...meter, red: meter.black, black: meter.red })
  }
  function choose(hole: string | null, objectId?: string | null) {
    const state = get()
    const {
      tool,
      probe,
      analysis: { document, meter },
    } = state
    const hit =
      findPart(document, objectId ?? null) ??
      (hole ? [...document.components, ...document.wires].find((part) => holes(part).includes(hole)) : null)
    if (tool === 'select') {
      set({ selection: hit?.id ?? null, notice: null, revealRight: state.revealRight + Number(!!hit) })
      if (objectId && hit && 'kind' in hit && hit.kind === 'switch') toggle(hit)
      return
    }
    if (tool === 'series') {
      if (hit && 'kind' in hit) insert(hit, hole)
      else notify('Choose a component pin to insert the meter.', true)
      return
    }
    if (!hole || !holeById.has(hole)) {
      notify('Choose a socket on the breadboard.', true)
      return
    }
    if (tool === 'probe' && probe && meter.connection === 'probes') {
      const next = { ...meter, [probe]: hole }
      setMeter(next, !next.red ? 'red' : !next.black ? 'black' : null)
      return
    }
    if (tool === 'bend') {
      const wire = selected()
      const point = holeById.get(hole)!
      if (wire && !('kind' in wire)) {
        edit({
          kind: 'putWire',
          wire: { ...wire, bends: [{ xMm: point.xMm, yMm: point.yMm, heightMm: 6 }] },
        })
      }
      return
    }
    const attempt = preview(state, hole)
    if (!attempt) return
    if (attempt.error) notify(attempt.error, true)
    else if (!attempt.command) set({ anchor: hole, notice: null })
    else {
      edit(attempt.command)
      if (tool === 'wire') set({ tool: 'wire', selection: null })
    }
  }

  return {
    store,
    notify,
    replace,
    cancel,
    edit,
    insertProject: (source: CircuitDocument, columns: number) => {
      const { history } = get()
      const document = insertCircuit(history.document, source, columns)
      transition(commit(history, { status: 'accepted', document, electrical: true }), null)
    },
    pick,
    pickDevice,
    params,
    connectVoltage: (red: string, black: string) =>
      setMeter({ mode: 'voltage', connection: 'probes', red, black }),
    openScope: () => set({ scopeOpen: true }),
    move,
    remove,
    rotate,
    toggle,
    value,
    wireColor,
    choose,
    startProbe,
    changeMode,
    insert,
    swap,
    clearMeter: () => setMeter(emptyMeter(get().analysis.meter.mode)),
    undo: () => transition(undo(get().history)),
    redo: () => transition(redo(get().history)),
    setProgress: (progress: ExperimentProgress) => set({ progress }),
    bend: () => set({ ...idle, tool: 'bend' }),
    straighten: () => {
      const wire = selected()
      if (wire && !('kind' in wire)) edit({ kind: 'putWire', wire: { ...wire, bends: [] } })
    },
  }
}
export type Lab = ReturnType<typeof createLab>
export type LabState = State
