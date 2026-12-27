import { messages } from '../sim/advanced'
import { board } from '../board'
import type { CircuitDocument, ExperimentContext, Measurement, MeterState, SimulationResult } from '../contracts'
import { solveCircuit } from '../sim/led'
import { measure, seriesConnection } from '../sim/meter'
import { buildNetlist } from '../sim/topology'

export type Analysis = ExperimentContext & { meter: MeterState; readonly measurement: Measurement }

export function analyze(
  document: CircuitDocument,
  meter: MeterState,
  previous?: Analysis,
  edited = true,
): Analysis {
  if (!edited && previous && JSON.stringify(previous.meter) === JSON.stringify(meter)) {
    return { ...previous, document, meter }
  }
  const series = seriesConnection(meter)
  if (!edited && previous && JSON.stringify(series) === JSON.stringify(seriesConnection(previous.meter))) {
    const { netlist, simulation } = previous
    return { document, meter, netlist, simulation, measurement: measure(netlist, simulation, meter) }
  }
  const id = (previous?.simulation.solveId ?? 0) + 1
  const netlist = buildNetlist(document, board, series)
  const simulation = solveCircuit(netlist, id)
  const measurement = measure(netlist, simulation, meter)
  // A rejected meter connection must not disable a healthy, unmodified circuit.
  if (series && measurement.status === 'invalid') {
    const original = buildNetlist(document, board)
    return { document, meter, measurement, netlist: original, simulation: solveCircuit(original, id) }
  }
  return { document, meter, netlist, simulation, measurement }
}

export function branchCurrent(solution: SimulationResult, id: string) {
  for (const island of solution.circuits) {
    const reading = island.readings?.branches[id]
    if (reading && Object.hasOwn(island.readings!.branches, id)) return reading.currentAmps
  }
  return null
}

const explanations: Record<string, string> = {
  ...messages,
  'source-short': 'Supply short. Disconnect the path between source terminals.',
  'contradictory-source': 'The voltage sources disagree. Check their polarity and wiring.',
  'redundant-source': 'Parallel ideal sources have indeterminate currents.',
  'led-overload': 'LED above 20 mA. Increase the series resistance.',
  'led-nonconvergence': 'LED solution did not converge. Check wiring and resistance.',
  singular: 'Circuit has no unique solution. Check source connections.',
  unreliable: 'The result is numerically unreliable. Check the component values.',
  'invalid-netlist': 'Invalid electrical values. Check the circuit.',
}

export function diagnostics(solution: SimulationResult) {
  return solution.circuits
    .flatMap((circuit) => circuit.diagnostics)
    .map((diagnostic) => ({
      ...diagnostic,
      message: explanations[diagnostic.code] ?? diagnostic.code,
    }))
    .sort(
      (a, b) =>
        Number(b.severity === 'error') - Number(a.severity === 'error') ||
        Number(b.code === 'led-overload') - Number(a.code === 'led-overload'),
    )
}
