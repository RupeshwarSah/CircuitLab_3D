import { board, holeById } from '../board'
import type { CircuitDocument, Component, EditorCommand, HoleId, Wire } from '../contracts'
import { applyEdit } from '../editor'
import { secondPinPosition } from '../model'

export interface PlacementInput {
  document: CircuitDocument
  tool: Component['kind'] | 'wire' | 'move'
  anchor: HoleId | null
  hole: HoleId
  rotation: Component['rotationDeg']
  moving: Component | Wire | null
  id: string
  color: string
}

export interface PlacementResult {
  /** An invalid command is available for drawing the preview only. */
  command: EditorCommand | null
  error: string | null
  holes: HoleId[]
}

// The 1.2 mm pick disks do not overlap at 2.54 mm pitch. Include their rounded edges.
const snapRadiusSquared = 1.2 ** 2 + 1e-12

export function nearestHole(xMm: number, yMm: number): HoleId | null {
  for (const hole of board.holes) {
    const dx = xMm - hole.xMm
    const dy = yMm - hole.yMm
    if (dx * dx + dy * dy <= snapRadiusSquared) return hole.id
  }
  return null
}

function preview(document: CircuitDocument, command: EditorCommand, holes: HoleId[]): PlacementResult {
  // Reuse the editor's full document validation, including replacement of moved items.
  const result = applyEdit(document, board, command)
  return { command, holes, error: result.status === 'rejected' ? result.reason : null }
}

const defaults = {
  resistor: { kind: 'resistor', resistanceOhms: 1_000 },
  led: { kind: 'led', forwardVoltageVolts: 2 },
  switch: { kind: 'switch', closed: true },
} as const

type Mounted = Exclude<Component, { kind: 'battery' }>
type NewPart = Pick<Component, 'id' | 'rotationDeg'> & (typeof defaults)[keyof typeof defaults]

function mount(document: CircuitDocument, hole: HoleId, part: Mounted | NewPart): PlacementResult {
  const first = holeById.get(hole)
  if (!first) return { command: null, error: `Unknown socket ${hole}.`, holes: [] }
  const target = secondPinPosition(part.kind, first, part.rotationDeg, board.pitchMm)
  const second = nearestHole(target.xMm, target.yMm)
  if (second === null) {
    return { command: null, error: 'The second pin misses the board sockets. Rotate or move the part.', holes: [hole] }
  }
  const component: Component = part.kind === 'led'
    ? { ...part, pins: { anode: hole, cathode: second } }
    : { ...part, pins: { a: hole, b: second } }
  return preview(document, { kind: 'putComponent', component }, [hole, second])
}

type Leads = Omit<Wire, 'start' | 'end'> | Omit<Extract<Component, { kind: 'battery' }>, 'pins'>

function connect({ document, anchor, hole }: PlacementInput, leads: Leads): PlacementResult {
  if (anchor === null) {
    if (!holeById.has(hole)) return { command: null, error: `Unknown socket ${hole}.`, holes: [] }
    // A first click has no complete editor command yet. Allow a move to reuse either old endpoint.
    const owner = document.components.find(part => part.id !== leads.id && Object.values(part.pins).includes(hole))
      ?? document.wires.find(wire => wire.id !== leads.id && (wire.start === hole || wire.end === hole))
    return { command: null, error: owner ? `${hole} is already occupied by ${owner.id}.` : null, holes: [hole] }
  }
  const command: EditorCommand = 'kind' in leads
    ? { kind: 'putComponent', component: { ...leads, pins: { positive: anchor, negative: hole } } }
    : { kind: 'putWire', wire: { ...leads, start: anchor, end: hole } }
  return preview(document, command, [anchor, hole])
}

/** One call per hover or click. Store the first endpoint only when command and error are both null. */
export function placement(input: PlacementInput): PlacementResult {
  const { tool, document, hole, id, rotation: rotationDeg } = input
  if (tool === 'move') {
    const selected = input.moving
    const item = selected && ('kind' in selected ? document.components : document.wires)
      .find(candidate => candidate.id === selected.id)
    if (!item) return { command: null, error: 'Select a part or wire to move.', holes: [] }
    if (!('kind' in item)) return connect(input, item)
    // The editor initializes rotation from the part, then updates it on each quarter-turn.
    return item.kind === 'battery'
      ? connect(input, { ...item, rotationDeg })
      : mount(document, hole, { ...item, rotationDeg })
  }

  // putComponent and putWire can also replace existing items. Only a move should do that here.
  if (document.components.some(part => part.id === id) || document.wires.some(wire => wire.id === id)) {
    return { command: null, error: `Duplicate ID "${id}".`, holes: [] }
  }
  if (tool === 'wire') return connect(input, { id, color: input.color, bends: [] })
  if (tool === 'battery') return connect(input, { id, kind: tool, rotationDeg, voltageVolts: 5 })
  return mount(document, hole, { id, rotationDeg, ...defaults[tool] })
}

const clockwise = { 0: 90, 90: 180, 180: 270, 270: 0 } as const

export function rotateComponent(component: Component, document: CircuitDocument): PlacementResult {
  const rotationDeg = clockwise[component.rotationDeg]
  if (component.kind === 'battery') {
    return preview(document, { kind: 'putComponent', component: { ...component, rotationDeg } },
      [component.pins.positive, component.pins.negative])
  }
  const anchor = component.kind === 'led' ? component.pins.anode : component.pins.a
  return mount(document, anchor, { ...component, rotationDeg })
}
