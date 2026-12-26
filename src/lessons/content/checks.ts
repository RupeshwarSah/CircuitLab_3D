import { board, holeById } from '../../board'
import type { Branch, NetId, Netlist } from '../../sim/contracts'
import { seriesConnection } from '../../sim/meter'
import type { MeterState } from '../../sim/meter/contracts'
import { buildNetlist } from '../../sim/topology'
import type { ExperimentContext, ExperimentDefinition } from '../contracts'

type Check = ExperimentDefinition['steps'][number]['check']
type Island = Netlist['circuits'][number]
type ProbePair = { red: string, black: string }

const pass = (feedback: string) => ({ complete: true, feedback })
const retry = (feedback: string) => ({ complete: false, feedback })
const near = (value: number, expected: number) =>
  Math.abs(value - expected) <= Math.max(Math.abs(expected) * 0.01, 1e-9)

const modeLabels = { current: 'DC A', voltage: 'DC V', resistance: 'Ω' }

function measured(
  mode: MeterState['mode'],
  expected: number | 'open',
  evaluate: (context: ExperimentContext, meter: MeterState) => ReturnType<Check>,
): Check {
  return context => {
    const { measurement } = context
    if (!measurement || measurement.meter.mode !== mode) {
      return retry(`Set the meter to ${modeLabels[mode]}.`)
    }
    if (measurement.solveId !== context.simulation.solveId) return retry('Take a fresh reading.')
    if (measurement.status === 'invalid') return retry(measurement.reason)
    if (measurement.status === 'incomplete') {
      return retry(mode === 'current' ? 'Insert the meter in series.' : 'Place both probes.')
    }
    if (expected === 'open') {
      if (measurement.status !== 'open') return retry('Find two strips with no path between them.')
    } else {
      if (measurement.status === 'open') return retry('The path is open. Check both connections.')
      if (!near(measurement.value, expected)) {
        if (expected > 0 && near(measurement.value, -expected)) {
          return retry('Reverse the probes or use the opposite pin for a positive reading.')
        }
        return retry('Check the component values, connections and meter position.')
      }
    }
    return evaluate(context, measurement.meter)
  }
}

function probes(meter: MeterState): ProbePair | null {
  if (meter.connection !== 'probes' || !meter.red || !meter.black || meter.red === meter.black) {
    return null
  }
  return { red: meter.red, black: meter.black }
}

export function continuity(step: 'strip' | 'trench' | 'bridge'): Check {
  return measured('resistance', step === 'trench' ? 'open' : 0, ({ document }, meter) => {
    const pair = probes(meter)
    const red = pair && holeById.get(pair.red)
    const black = pair && holeById.get(pair.black)
    if (!red || !black || !red.groupId.startsWith('strip.') || !black.groupId.startsWith('strip.')) {
      return retry('Use two different terminal holes away from the power rails.')
    }
    if (step === 'strip') {
      return red.groupId === black.groupId
        ? pass('All five holes in a strip share one metal contact.')
        : retry('Use one numbered column on the same side of the center gap.')
    }
    if (red.xMm !== black.xMm || red.groupId === black.groupId) {
      return retry('Probe opposite sides of the gap in the same numbered column.')
    }
    if (step === 'trench') return pass('OL confirms the gap separates the two strips.')
    // Check that a jumper path alone bridges these strips, even if a switch is also present.
    const { netByHole } = buildNetlist({ ...document, components: [] }, board)
    return netByHole[red.id] === netByHole[black.id]
      ? pass('The jumper joins the two strips into one electrical node.')
      : retry('Bridge the two strips with a wire.')
  })
}

/** Only the probed circuit matters. An independent build may occupy the same board. */
function probedIsland(netlist: Netlist, meter: MeterState) {
  const pair = probes(meter)
  if (!pair) return null
  const red = netlist.netByHole[pair.red]
  const black = netlist.netByHole[pair.black]
  if (!red || !black || red === black) return null
  const island = netlist.circuits.find(c => c.nets.includes(red) && c.nets.includes(black))
  if (!island) return null
  const resistors = island.branches.filter(b => b.kind === 'resistor')
  if (resistors.length !== 2 || !resistors.every(r => near(r.resistanceOhms, 1000))) return null
  return { red, black, island, resistors }
}

function joins(branch: Branch, left: NetId, right: NetId): boolean {
  return (branch.from === left && branch.to === right) || (branch.from === right && branch.to === left)
}

function junction(island: Island, resistors: readonly Branch[], left: NetId, right: NetId) {
  if (island.nets.length !== 3 || left === right) return null
  const mid = island.nets.find(net => net !== left && net !== right)
  return mid && resistors.some(r => joins(r, left, mid)) && resistors.some(r => joins(r, right, mid))
    ? mid : null
}

export function network(shape: 'series' | 'parallel'): Check {
  return measured('resistance', shape === 'series' ? 2000 : 500, ({ netlist }, meter) => {
    const pair = probedIsland(netlist, meter)
    if (!pair || pair.island.branches.length !== 2) return retry('Measure two 1 kΩ resistors together.')
    const { red, black, island, resistors } = pair
    if (shape === 'series') {
      return junction(island, resistors, red, black)
        ? pass('One path through both resistors gives 1 kΩ + 1 kΩ = 2 kΩ.')
        : retry('Probe the two outer ends of the chain.')
    }
    return resistors.every(r => joins(r, red, black))
      ? pass('Two equal paths in parallel halve the resistance to 500 Ω.')
      : retry('Connect each resistor across the same pair of strips.')
  })
}

export function divider(step: 'supply' | 'midpoint'): Check {
  return measured('voltage', step === 'supply' ? 5 : 2.5, ({ netlist }, meter) => {
    const pair = probedIsland(netlist, meter)
    const source = pair?.island.branches.find(b => b.kind === 'battery')
    if (!pair || !source || !near(source.voltageVolts, 5) || pair.island.branches.length !== 3) {
      return retry('Connect a 5 V battery across two 1 kΩ resistors in series.')
    }
    const mid = junction(pair.island, pair.resistors, source.from, source.to)
    if (!mid) return retry('Join the two resistors at a single midpoint.')
    if (pair.black !== source.to) return retry('Keep black on the battery negative strip.')
    if (step === 'supply') {
      return pair.red === source.from ? pass('The supply is 5 V.') : retry('Probe battery positive with red.')
    }
    return pair.red === mid
      ? pass('The midpoint sits halfway between 0 V and 5 V.')
      : retry('Put red where the two resistors meet.')
  })
}

/** A connected series loop has two branch ends per node, without any bypassed part. */
function seriesLoop(edges: readonly Pick<Branch, 'from' | 'to'>[]) {
  const degree = new Map<NetId, number>()
  for (const { from, to } of edges) {
    if (from === to) return false
    for (const net of [from, to]) degree.set(net, (degree.get(net) ?? 0) + 1)
  }
  return [...degree.values()].every(count => count === 2)
}

function powered(island: Island, ohms: number) {
  return island.branches.some(b => b.kind === 'battery' && near(b.voltageVolts, 5))
    && island.branches.some(b => b.kind === 'resistor' && near(b.resistanceOhms, ohms))
}

export function switched(closed: boolean): Check {
  return measured('current', closed ? 0.0025 : 0, ({ document, netlist }, meter) => {
    const metered = netlist.circuits.find(c => c.branches.some(b => b.kind === 'meterSource'))
    const toggle = document.components.filter(c => c.kind === 'switch').find(c =>
      Object.values(c.pins).some(hole => metered?.nets.includes(netlist.netByHole[hole]!)))
    if (!toggle || toggle.closed !== closed) return retry(closed ? 'Close the switch.' : 'Open the switch.')
    // Test the graph with the switch open, so bypasses and dangling switches cannot pass.
    const open = closed ? buildNetlist({
      ...document,
      components: document.components.map(c => c === toggle ? { ...toggle, closed: false } : c),
    }, board, seriesConnection(meter)) : netlist
    const island = open.circuits.find(c => c.branches.some(b => b.kind === 'meterSource'))
    const source = island?.branches.find(b => b.kind === 'meterSource')
    const guidance = 'Put the switch, 5 V battery, 2 kΩ resistor and meter in one loop.'
    if (!island || !source || !powered(island, 2000) || island.branches.length !== 3) {
      return retry(guidance)
    }
    const at = (pin: 'a' | 'b') => meter.connection === 'insertion'
      && meter.pin.componentId === toggle.id && meter.pin.pin === pin
      ? source.to : open.netByHole[toggle.pins[pin]]
    const from = at('a')
    const to = at('b')
    if (!from || !to || !island.nets.includes(from) || !island.nets.includes(to)) return retry(guidance)
    if (!seriesLoop([...island.branches, { from, to }])) return retry(guidance)
    return pass(closed
      ? 'The closed switch completes the path. 5 V divided by 2 kΩ gives 2.5 mA.'
      : 'Opening the switch interrupts the path, so the current drops to zero.')
  })
}

export function led(requireMeter: boolean): Check {
  const checkLoop: Check = ({ netlist, simulation }) => {
    for (const island of netlist.circuits) {
      const diode = island.branches.find(b => b.kind === 'led')
      const metered = island.branches.some(b => b.kind === 'meterSource')
      if (!diode || !near(diode.forwardVoltageVolts, 2) || !powered(island, 290)
        || (requireMeter && !metered) || island.branches.length !== (metered ? 4 : 3)
        || !seriesLoop(island.branches)) continue
      const result = simulation.circuits.find(c => c.referenceNetId === island.referenceNetId)
      const current = result?.readings?.branches[diode.id]?.currentAmps
      if (current != null && near(current, 0.01)) {
        return pass(requireMeter
          ? 'The LED and resistor carry the same 10 mA in series.'
          : 'The anode faces positive and the LED now conducts.')
      }
    }
    return retry('Check the LED polarity and keep the 290 Ω resistor in the 5 V loop.')
  }
  return requireMeter ? measured('current', 0.01, checkLoop) : checkLoop
}
