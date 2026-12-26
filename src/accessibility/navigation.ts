import { board, holeById } from '../board'
import type { BoardLayout, CircuitDocument } from '../contracts'

type Socket = BoardLayout['holes'][number]
const rowsByY = new Map<number, Socket[]>()
const groups = new Map<string, string[]>()

for (const hole of board.holes) {
  const row = rowsByY.get(hole.yMm) ?? []
  row.push(hole)
  rowsByY.set(hole.yMm, row)
  const group = groups.get(hole.groupId) ?? []
  group.push(hole.id)
  groups.set(hole.groupId, group)
}

const rows = Array.from(rowsByY.keys()).sort((a, b) => a - b)
for (const row of rowsByY.values()) row.sort((a, b) => a.xMm - b.xMm)

/** Cross the trench and rail gaps by geometry, without implying electrical continuity. */
export function adjacentHole(id: string | null, key: string): string {
  const current = id && holeById.get(id)
  if (!current) return 'A1'

  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const row = rowsByY.get(current.yMm)!
    const offset = key === 'ArrowLeft' ? -1 : 1
    return row[row.indexOf(current) + offset]?.id ?? current.id
  }
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return current.id
  const nextY = rows[rows.indexOf(current.yMm) + (key === 'ArrowUp' ? -1 : 1)]
  if (nextY === undefined) return current.id
  // Rails have fewer sockets than terminal rows. Prefer the left socket on a tie.
  const distance = (hole: Socket) => Math.abs(hole.xMm - current.xMm)
  return rowsByY.get(nextY)!.reduce((best, hole) =>
    distance(hole) < distance(best) - 1e-6 ? hole : best,
  ).id
}

export function occupancy(document: CircuitDocument) {
  const labels = new Map<string, string>()
  for (const component of document.components) {
    for (const [pin, id] of Object.entries(component.pins)) {
      labels.set(id, `${component.kind} ${component.id}, pin ${pin}`)
    }
  }
  for (const wire of document.wires) {
    labels.set(wire.start, `wire to ${wire.end}`)
    labels.set(wire.end, `wire to ${wire.start}`)
  }
  return labels
}

export function socketDescription(id: string, occupant?: string) {
  const hole = holeById.get(id)
  if (!hole) return ''
  const group = groups.get(hole.groupId)!
  const strip = hole.groupId.startsWith('strip.')
    ? `strip ${group[0]} through ${group.at(-1)}`
    : `${hole.groupId.replaceAll('.', ' ')} rail segment`
  return `${id}, ${strip}, ${occupant ?? 'empty'}.`
}
