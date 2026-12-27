import { registry, validParams } from '../registry'
import type { BoardLayout, HoleId } from './board'
import type { CircuitDocument, Component } from './circuit'
import { documentSchema } from './schema'

type Hole = BoardLayout['holes'][number]
type MountedKind = Exclude<Component['kind'], 'battery' | 'device'>

const directions = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] } as const

/** Clockwise in board coordinates. Only a hole at this point can take the second pin. */
export function secondPinPosition(
  kind: MountedKind,
  anchor: Pick<Hole, 'xMm' | 'yMm'>,
  rotationDeg: Component['rotationDeg'],
  pitchMm: number,
) {
  const distance = registry[kind].pins[1]!.x * pitchMm
  const [dx, dy] = directions[rotationDeg]
  return { xMm: anchor.xMm + dx * distance, yMm: anchor.yMm + dy * distance }
}

export function pinPosition(
  pin: { x: number; y: number },
  anchor: Pick<Hole, 'xMm' | 'yMm'>,
  rotation: Component['rotationDeg'],
  pitch: number,
) {
  const [dx, dy] = directions[rotation]
  return {
    xMm: anchor.xMm + pitch * (dx * pin.x - dy * pin.y),
    yMm: anchor.yMm + pitch * (dy * pin.x + dx * pin.y),
  }
}

// Index each immutable layout once across successive placement previews and edits.
const layouts = new WeakMap<BoardLayout, ReadonlyMap<HoleId, Hole>>()

function holesFor(board: BoardLayout) {
  let holes = layouts.get(board)
  if (!holes) {
    holes = new Map(board.holes.map((hole) => [hole.id, hole]))
    layouts.set(board, holes)
  }
  return holes
}

function checkDocument(input: unknown, board: BoardLayout): string | CircuitDocument {
  const result = documentSchema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (!issue) return 'Invalid circuit document.'
    return `${issue.path.join('.') || 'Circuit'}: ${issue.message}`
  }
  const document = result.data
  if (document.boardLayoutId !== board.id) {
    return `This circuit requires board ${document.boardLayoutId}. The current board is ${board.id}.`
  }

  const holes = holesFor(board)
  const ids = new Set<string>()
  const occupied = new Map<HoleId, string>()

  function place(id: string, ...list: HoleId[]) {
    if (ids.has(id)) return `Duplicate ID "${id}".`
    ids.add(id)
    if (new Set(list).size !== list.length) return `${id} needs two distinct holes.`
    for (const hole of list) {
      if (!holes.has(hole)) return `${id} refers to unknown hole ${hole}.`
      const owner = occupied.get(hole)
      if (owner) return `${hole} is already occupied by ${owner}.`
      occupied.set(hole, id)
    }
    return null
  }

  for (const part of document.components) {
    if (part.kind === 'device') {
      const { pins } = registry[part.model]
      if (!validParams(part.model, part.params)) return 'Invalid parameters for ' + part.id
      if (
        Object.keys(part.pins).length !== pins.length ||
        pins.some((p) => !Object.hasOwn(part.pins, p.key)) ||
        Object.keys(part.labels ?? {}).some((key) => !pins.some((p) => p.key === key))
      )
        return 'Invalid pins for ' + part.id
      const error = place(part.id, ...Object.values(part.pins))
      if (error) return error
      const footprint = registry[part.asset ?? part.model].pins
      const anchor = holes.get(part.pins[pins[0]!.key]!)!
      if (
        pins.length !== footprint.length ||
        pins.some((pin, i) => {
          const other = footprint[i]!
          const expected = pinPosition(pin, anchor, part.rotationDeg, board.pitchMm)
          const actual = holes.get(part.pins[pin.key]!)!
          return (
            pin.x !== other.x ||
            pin.y !== other.y ||
            Math.hypot(actual.xMm - expected.xMm, actual.yMm - expected.yMm) > 1e-6
          )
        })
      )
        return 'Footprint mismatch for ' + part.id
      continue
    }
    const [first, second] =
      part.kind === 'battery'
        ? [part.pins.positive, part.pins.negative]
        : part.kind === 'led'
          ? [part.pins.anode, part.pins.cathode]
          : [part.pins.a, part.pins.b]
    const error = place(part.id, first, second)
    if (error) return error
    if (part.kind === 'battery') continue
    const expected = secondPinPosition(part.kind, holes.get(first)!, part.rotationDeg, board.pitchMm)
    const actual = holes.get(second)!
    // Ignore floating-point roundoff in decimal socket coordinates.
    if (Math.abs(actual.xMm - expected.xMm) > 1e-6 || Math.abs(actual.yMm - expected.yMm) > 1e-6) {
      const spacing = Number((registry[part.kind].pins[1]!.x * board.pitchMm).toFixed(2))
      return `${part.id} needs its second pin ${spacing} mm from ${first} at ${part.rotationDeg}°.`
    }
  }
  for (const wire of document.wires) {
    const error = place(wire.id, wire.start, wire.end)
    if (error) return error
  }
  return document
}

/** Return the first edit rejection without mutating the document or the board. */
export function validateDocument(document: CircuitDocument, board: BoardLayout): string | null {
  const result = checkDocument(document, board)
  return typeof result === 'string' ? result : null
}

/** Return a validated copy so future changes to the input cannot affect editor history. */
export function parseDocument(input: unknown, board: BoardLayout): CircuitDocument {
  const result = checkDocument(input, board)
  if (typeof result === 'string') throw new Error(result)
  return result
}
