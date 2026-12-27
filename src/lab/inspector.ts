import type { PartKind, PartSelection } from '../ui/parts'
import { branchCurrent, diagnostics } from './analysis'
import { findPart, holes, type LabState } from './state'

export function inspect(state: LabState): PartSelection | null {
  const { simulation, document, netlist } = state.analysis
  const part = findPart(document, state.selection)
  if (!part) return null
  const id = part.id
  const pins = holes(part)
  const a = netlist.netByHole[pins[0]!]!
  const b = netlist.netByHole[pins[1]!]!
  const nets = netlist.circuits.filter((c) => c.nets.includes(a) || c.nets.includes(b))
  const relevant = simulation.circuits.filter((c) =>
    nets.some((n) => n.referenceNetId === c.referenceNetId),
  )
  const failed = relevant.some((c) => c.status === 'failed')
  const reading = relevant.find((c) => c.readings?.voltageVolts[a] !== undefined)?.readings
  const voltage =
    reading && reading.voltageVolts[b] !== undefined
      ? reading.voltageVolts[a]! - reading.voltageVolts[b]
      : !failed && a === b
        ? 0
        : null
  const diagnostic = diagnostics(simulation).find((d) => d.componentIds.includes(id))?.message
  if (!('kind' in part)) return { kind: 'wire', id, holes: pins, color: part.color, voltage, diagnostic }
  return {
    id,
    kind: part.kind,
    ...(part.kind === 'device' ? { device: part } : {}),
    holes: pins,
    voltage,
    diagnostic,
    current: failed ? null : part.kind === 'switch' && !part.closed ? 0 : branchCurrent(simulation, id),
    value:
      part.kind === 'resistor'
        ? part.resistanceOhms
        : part.kind === 'battery'
          ? part.voltageVolts
          : part.kind === 'led'
            ? part.forwardVoltageVolts
            : null,
    closed: part.kind === 'switch' ? part.closed : undefined,
  }
}

export function counts({ analysis: { document } }: LabState) {
  const kinds: Record<PartKind, number> = {
    device: 0,
    resistor: 0,
    battery: 0,
    switch: 0,
    led: 0,
    wire: document.wires.length,
  }
  for (const component of document.components) kinds[component.kind]++
  return kinds
}
