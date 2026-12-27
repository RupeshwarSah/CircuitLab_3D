import { compile } from '../advanced/engine'
import type { NetId, Netlist, SeriesConnection, SimulationResult } from '../contracts'
import { solveLinear } from '../linear'
import type { Measure, Measurement, MeterState } from './contracts'

type Snapshot = Pick<Measurement, 'solveId' | 'meter'>
type Island = Netlist['circuits'][number]
const testAmps = 0.001

/** Voltage and resistance probes never alter the workbench circuit. */
export function seriesConnection(meter: MeterState | null): SeriesConnection | undefined {
  if (meter?.mode !== 'current') return undefined
  if (meter.connection === 'insertion') return { connection: 'insertion', pin: meter.pin }
  const { red, black } = meter
  if (red === null || black === null) return undefined
  return { connection: 'probes', red, black }
}

function invalid(snapshot: Snapshot, reason: string): Measurement {
  return { ...snapshot, status: 'invalid', reason }
}

function reading(snapshot: Snapshot, value: number): Measurement {
  if (!Number.isFinite(value)) return invalid(snapshot, 'Unable to obtain a reliable measurement.')
  return { ...snapshot, status: 'reading', value: value === 0 ? 0 : value }
}

function current(
  snapshot: Snapshot,
  netlist: Netlist,
  simulation: SimulationResult,
  probes?: { red: NetId; black: NetId },
): Measurement {
  for (const island of netlist.circuits) {
    const source = island.branches.find(branch => branch.kind === 'meterSource')
    if (!source) continue
    if (probes && (source.from !== probes.red || source.to !== probes.black)) break
    if (source.from === source.to) {
      return invalid(snapshot, 'The meter is bypassed. Open the path and connect in series.')
    }

    const result = simulation.circuits.find(c => c.referenceNetId === island.referenceNetId)
    if (result?.status === 'failed') {
      const sourceFault = result.diagnostics.some(d =>
        d.code === 'source-short' || d.code === 'contradictory-source')
      return invalid(snapshot, sourceFault
        ? 'Supply short or conflict. Put the meter in series, away from the supply terminals.'
        : 'Resolve the circuit fault before measuring current.')
    }
    const amps = result?.readings.branches['@meter']?.currentAmps
    if (amps === null) {
      return invalid(snapshot, 'Indeterminate current. Remove the extra path around the meter.')
    }
    if (amps !== undefined) return reading(snapshot, amps)
  }
  return invalid(snapshot, 'Reconnect the meter in series or select a component pin.')
}

function resistance(
  snapshot: Snapshot,
  red: NetId,
  black: NetId,
  redIsland: Island | undefined,
  blackIsland: Island | undefined,
): Measurement {
  for (const island of new Set([redIsland, blackIsland])) {
    if (island?.branches.some(branch => branch.kind === 'battery')) {
      return invalid(snapshot, 'Disconnect the battery before measuring resistance.')
    }
    if (island?.branches.some(branch => branch.kind === 'device' && branch.model !== 'potentiometer')) {
      return invalid(snapshot, 'Resistance mode requires an isolated resistor, potentiometer or switch network.')
    }
    if (island?.branches.some(branch => branch.kind === 'led')) {
      return invalid(snapshot, 'Disconnect the LED to measure the resistor network.')
    }
  }
  if (red === black) return reading(snapshot, 0)
  if (!redIsland || redIsland !== blackIsland) return { ...snapshot, status: 'open' }

  // The test source returns current from black to red through the instrument.
  if (redIsland.branches.some(b => b.kind === 'device')) {
    try {
      const solution = compile(redIsland, 'dc')({ mode: 'dc', test: { red, black, amps: testAmps } })
      return reading(snapshot, (solution.voltage(red) - solution.voltage(black)) / testAmps)
    } catch {
      return invalid(snapshot, 'Unable to solve the resistance test circuit.')
    }
  }
  const trial = solveLinear(redIsland, undefined, { from: black, to: red, currentAmps: testAmps })
  const voltages = trial.readings?.voltageVolts
  const redVolts = voltages?.[red]
  const blackVolts = voltages?.[black]
  if (redVolts === undefined || blackVolts === undefined || redVolts < blackVolts) {
    return invalid(snapshot, 'Unable to solve the resistance test circuit.')
  }
  return reading(snapshot, (redVolts - blackVolts) / testAmps)
}

export const measure: Measure = (netlist, simulation, meter) => {
  const snapshot = { solveId: simulation.solveId, meter }
  if (meter.connection === 'insertion') return current(snapshot, netlist, simulation)
  if (meter.red === null || meter.black === null) return { ...snapshot, status: 'incomplete' }

  const red = netlist.netByHole[meter.red]
  const black = netlist.netByHole[meter.black]
  if (typeof red !== 'string' || typeof black !== 'string') {
    return invalid(snapshot, 'Place both probes on valid board contacts.')
  }
  if (meter.mode === 'current') return current(snapshot, netlist, simulation, { red, black })

  const redIsland = netlist.circuits.find(c => c.nets.includes(red))
  const blackIsland = netlist.circuits.find(c => c.nets.includes(black))
  if ([redIsland, blackIsland].some(c => c?.branches.some(branch => branch.kind === 'meterSource'))) {
    return invalid(snapshot, 'Remove the series meter before measuring ' + meter.mode + '.')
  }
  if (meter.mode === 'resistance') return resistance(snapshot, red, black, redIsland, blackIsland)

  // Unused board strips have no solver island, but points on one strip are equipotential.
  if (!redIsland && red === black) return reading(snapshot, 0)
  if (!redIsland || redIsland !== blackIsland) {
    return invalid(snapshot, 'No shared voltage reference. Place both probes in one circuit.')
  }
  const result = simulation.circuits.find(c => c.referenceNetId === redIsland.referenceNetId)
  const redVolts = result?.readings?.voltageVolts[red]
  const blackVolts = result?.readings?.voltageVolts[black]
  if (redVolts === undefined || blackVolts === undefined) {
    return invalid(snapshot, 'Resolve the circuit fault before measuring voltage.')
  }
  return reading(snapshot, redVolts - blackVolts)
}
