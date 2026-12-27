import { operatingPoint } from '../advanced'
import type { CircuitResult, Netlist, SolveCircuit } from '../contracts'
import { solveLinear } from '../linear'

const ratedAmps = 0.02
const maxIterations = 32

/** Normalized forward light output. Leakage and absent measurements leave the lens dark. */
export function ledBrightness(currentAmps: number | null | undefined): number {
  if (currentAmps == null || !Number.isFinite(currentAmps) || currentAmps <= 1e-8) return 0
  return Math.min(1, currentAmps / ratedAmps)
}

function solveIsland(island: Netlist['circuits'][number]): CircuitResult {
  if (island.branches.some(b => b.kind === 'device')) return operatingPoint(island)
  const leds = island.branches.filter(branch => branch.kind === 'led')
  if (!leds.length) return solveLinear(island)

  // Start with only leakage paths. Change every inconsistent LED together so
  // branch ordering cannot affect which state is considered on the next pass.
  const conducting = new Set<string>()
  const visited = new Set<string>()
  while (visited.size < maxIterations) {
    const state = leds.map(led => conducting.has(led.id) ? '1' : '0').join('')
    if (visited.has(state)) break
    visited.add(state)

    const result = solveLinear(island, conducting)
    if (result.status === 'failed') return result
    const { voltageVolts, branches } = result.readings
    let changed = false
    for (const { id, from, to, forwardVoltageVolts } of leds) {
      const drop = voltageVolts[from]! - voltageVolts[to]!
      // Preserve the current state within 1 nV of the knee to avoid roundoff chatter.
      if (Math.abs(drop - forwardVoltageVolts) <= 1e-9) continue
      const on = drop > forwardVoltageVolts
      if (conducting.has(id) === on) continue
      if (on) conducting.add(id)
      else conducting.delete(id)
      changed = true
    }
    if (changed) continue

    // Allow 1 pA of roundoff at the rating. Keep the actual current for the meter.
    const overloaded = [...conducting].filter(id => (branches[id]?.currentAmps ?? 0) > ratedAmps + 1e-12)
    if (!overloaded.length) return result
    return {
      ...result,
      diagnostics: [
        ...result.diagnostics,
        { severity: 'warning', code: 'led-overload', componentIds: overloaded },
      ],
    }
  }

  return {
    status: 'failed',
    referenceNetId: island.referenceNetId,
    diagnostics: [{ severity: 'error', code: 'led-nonconvergence', componentIds: leds.map(led => led.id) }],
  }
}

export const solveCircuit: SolveCircuit = (netlist, solveId) => ({
  solveId,
  circuits: netlist.circuits.map(solveIsland),
})
