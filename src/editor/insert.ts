import { board, holeById } from '../board'
import { nearestHole } from '../interaction'
import { parseDocument } from '../model'
import type { CircuitDocument } from '../model/circuit'

/** Flatten a saved module. Horizontal translations must preserve the exact
 * partition of used contacts, even across gaps and splits in the supply rails. */
export function insertCircuit(target: CircuitDocument, source: CircuitDocument, columns: number) {
  if (!Number.isInteger(columns)) throw Error('Choose a whole number of columns.')
  if (!source.components.length && !source.wires.length) throw Error('The selected project is empty.')
  const used = new Set([...target.components, ...target.wires].map((c) => c.id))
  let seq = 1
  while ([...source.components, ...source.wires].some((c) => used.has('M' + seq + '.' + c.id))) seq++
  const prefix = 'M' + seq + '.'
  const groups = new Map<string, string>()
  const dx = columns * board.pitchMm
  function translate(id: string) {
    const socket = holeById.get(id)!
    const next = nearestHole(socket.xMm + dx, socket.yMm)
    if (!next) throw Error('Socket ' + id + ' misses the board. Try a different offset.')
    const group = holeById.get(next)!.groupId
    if (
      groups.has(socket.groupId)
        ? groups.get(socket.groupId) !== group
        : [...groups.values()].includes(group)
    )
      throw Error('This offset changes rail connections. Try a different offset.')
    groups.set(socket.groupId, group)
    return next
  }
  const parts = source.components.map((c) => ({
    ...c,
    id: prefix + c.id,
    pins: Object.fromEntries(Object.entries(c.pins).map(([role, hole]) => [role, translate(hole)])),
  }))
  const wires = source.wires.map((w) => ({
    ...w,
    id: prefix + w.id,
    start: translate(w.start),
    end: translate(w.end),
    bends: w.bends.map((b) => ({ ...b, xMm: b.xMm + dx })),
  }))
  return parseDocument(
    { ...target, components: [...target.components, ...parts], wires: [...target.wires, ...wires] },
    board,
  )
}
