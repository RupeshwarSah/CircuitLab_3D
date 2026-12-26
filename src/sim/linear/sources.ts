import type { Branch, NetId, SimulationDiagnostic } from '../contracts'

type Source = Extract<Branch, { kind: 'battery' | 'meterSource' }>

interface Edge {
  readonly to: NetId
  readonly id: string
  readonly drop: number
}

// The accepted voltage constraints form a forest. A path between two terminals
// gives both the implied voltage and every source participating in a new loop.
function findPath(
  tree: Map<NetId, Edge[]>,
  from: NetId,
  to: NetId,
  previous?: NetId,
): Edge[] | undefined {
  if (from === to) return []
  for (const edge of tree.get(from) ?? []) {
    if (edge.to === previous) continue
    const path = findPath(tree, edge.to, to, from)
    if (path) {
      path.push(edge)
      return path
    }
  }
  return undefined
}

export function classifySources(branches: readonly Branch[]) {
  const independent: Source[] = []
  const indeterminate = new Set<string>()
  const diagnostics: SimulationDiagnostic[] = []
  const tree = new Map<NetId, Edge[]>()

  for (const branch of branches) {
    if (branch.kind !== 'battery' && branch.kind !== 'meterSource') continue
    const { id, from, to, voltageVolts } = branch
    if (from === to && voltageVolts !== 0) {
      diagnostics.push({ severity: 'error', code: 'source-short', componentIds: [id] })
      continue
    }

    const path = findPath(tree, from, to)
    if (!path) {
      independent.push(branch)
      tree.set(from, [...(tree.get(from) ?? []), { id, to, drop: voltageVolts }])
      tree.set(to, [...(tree.get(to) ?? []), { id, to: from, drop: -voltageVolts }])
      continue
    }

    const ids = [...path.map(edge => edge.id), id]
    const implied = path.reduce((sum, edge) => sum + edge.drop, 0)
    const scale = path.reduce((sum, edge) => sum + Math.abs(edge.drop), Math.abs(voltageVolts))
    if (Math.abs(implied - voltageVolts) > 1e-12 * scale) {
      diagnostics.push({ severity: 'error', code: 'contradictory-source', componentIds: ids })
    } else {
      for (const loopId of ids) indeterminate.add(loopId)
      diagnostics.push({ severity: 'warning', code: 'redundant-source', componentIds: ids })
    }
  }
  return { independent, indeterminate, diagnostics }
}
