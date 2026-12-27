import type {
  Branch,
  BranchReadings,
  CircuitResult,
  NetId,
  Netlist,
  SimulationDiagnostic,
} from '../contracts'
import { eliminate } from './matrix'
import { classifySources } from './sources'

type Circuit = Netlist['circuits'][number]
type Passive = Extract<Branch, { kind: 'resistor' | 'led' }>

/** Optional ideal test current for measuring resistance. */
interface Injection {
  readonly from: NetId
  readonly to: NetId
  readonly currentAmps: number
}

function model(branch: Passive, conducting: ReadonlySet<string>) {
  if (branch.kind === 'resistor') return { ohms: branch.resistanceOhms, offset: 0 }
  return conducting.has(branch.id)
    ? { ohms: 10, offset: branch.forwardVoltageVolts }
    : { ohms: 1e9, offset: 0 }
}

function valid(branch: Branch): boolean {
  switch (branch.kind) {
    case 'device':
      return false // Multi-terminal devices use the advanced solver.
    case 'resistor':
      return Number.isFinite(branch.resistanceOhms) && branch.resistanceOhms > 0
    case 'led':
      return Number.isFinite(branch.forwardVoltageVolts) && branch.forwardVoltageVolts > 0
    case 'battery':
      return Number.isFinite(branch.voltageVolts)
    case 'meterSource':
      return branch.voltageVolts === 0
  }
}

/** Varying scales matter when checking KCL across both leakage paths and loads. */
class Balance {
  private sum = 0
  private magnitude = 0

  add(value: number) {
    this.sum += value
    this.magnitude += Math.abs(value)
  }

  within(absolute: number) {
    return Number.isFinite(this.magnitude) && Math.abs(this.sum) <= absolute + 1e-9 * this.magnitude
  }
}

function assemble(
  branches: readonly Branch[],
  node: ReadonlyMap<NetId, number>,
  source: ReadonlyMap<string, number>,
  conducting: ReadonlySet<string>,
  injection?: Injection,
) {
  const size = node.size + source.size
  const rows = Array.from({ length: size }, () => new Float64Array(size + 1))
  function add(i: number | undefined, j: number | undefined, value: number) {
    if (i === undefined || j === undefined) return
    const row = rows[i]!
    row[j] = row[j]! + value
  }
  for (const branch of branches) {
    const a = node.get(branch.from)
    const b = node.get(branch.to)
    if (a === b) continue
    if (branch.kind === 'resistor' || branch.kind === 'led') {
      const { ohms, offset } = model(branch, conducting)
      const g = 1 / ohms
      add(a, a, g)
      add(a, b, -g)
      add(b, a, -g)
      add(b, b, g)
      add(a, size, offset * g)
      add(b, size, -offset * g)
    } else if (branch.kind !== 'device') {
      const k = source.get(branch.id)
      if (k === undefined) continue
      add(a, k, 1)
      add(b, k, -1)
      add(k, a, 1)
      add(k, b, -1)
      add(k, size, branch.voltageVolts)
    }
  }
  if (injection) {
    add(node.get(injection.from), size, -injection.currentAmps)
    add(node.get(injection.to), size, injection.currentAmps)
  }
  return rows
}

/** Solve one island at a fixed LED operating state using modified nodal analysis. */
export function solveLinear(
  circuit: Circuit,
  conducting: ReadonlySet<string> = new Set(),
  injection?: Injection,
): CircuitResult {
  const { referenceNetId, nets, branches } = circuit
  function fail(code: string, componentIds: string[] = []): CircuitResult {
    const diagnostic: SimulationDiagnostic = { severity: 'error', code, componentIds }
    return { status: 'failed', referenceNetId, diagnostics: [diagnostic] }
  }
  const currentBalance = new Map(nets.map(id => [id, new Balance()]))
  if (currentBalance.size !== nets.length || !currentBalance.has(referenceNetId)) {
    return fail('invalid-netlist')
  }
  const known = ({ from, to }: Branch | Injection) =>
    currentBalance.has(from) && currentBalance.has(to)
  if (injection && (!known(injection) || !Number.isFinite(injection.currentAmps))) {
    return fail('invalid-netlist')
  }
  const ids = new Set<string>()
  for (const branch of branches) {
    if (!known(branch) || !valid(branch) || ids.has(branch.id)) {
      return fail('invalid-netlist', [branch.id])
    }
    ids.add(branch.id)
  }

  const { independent, indeterminate, diagnostics } = classifySources(branches)
  if (diagnostics.some(d => d.severity === 'error')) {
    return { status: 'failed', referenceNetId, diagnostics }
  }

  // KCL rows omit the 0 V reference. Each independent source adds one current
  // unknown and one constraint on the potential difference at its terminals.
  const nodes = nets.filter(id => id !== referenceNetId)
  const node = new Map(nodes.map((id, i) => [id, i]))
  const source = new Map(independent.map((branch, i) => [branch.id, nodes.length + i]))
  const solution = eliminate(assemble(branches, node, source, conducting, injection))
  if (typeof solution === 'string') return fail(solution)

  const voltageVolts = Object.fromEntries(nets.map(id =>
    [id, id === referenceNetId ? 0 : solution[node.get(id)!]!] as const,
  ))
  const readings = new Map<string, BranchReadings>()
  const powerBalance = new Balance()
  function account({ from, to }: Branch | Injection, amps: number) {
    currentBalance.get(from)!.add(amps)
    currentBalance.get(to)!.add(-amps)
    const watts = (voltageVolts[from]! - voltageVolts[to]!) * amps
    powerBalance.add(watts)
    return watts
  }
  if (injection) account(injection, injection.currentAmps)
  for (const branch of branches) {
    const drop = voltageVolts[branch.from]! - voltageVolts[branch.to]!
    let amps: number
    if (branch.kind === 'resistor' || branch.kind === 'led') {
      const { ohms, offset } = model(branch, conducting)
      amps = (drop - offset) / ohms
    } else if (branch.kind === 'device') return fail('invalid-netlist')
    else {
      if (Math.abs(drop - branch.voltageVolts) > 1e-9 + 1e-9 * Math.abs(branch.voltageVolts)) {
        return fail('unreliable', [branch.id])
      }
      // A zero current on omitted constraints gives one representative solution
      // for balance checks. No current on a redundant loop is uniquely measured.
      const k = source.get(branch.id)
      amps = k === undefined ? 0 : solution[k]!
    }
    const watts = account(branch, amps)
    readings.set(branch.id, indeterminate.has(branch.id)
      ? { currentAmps: null, powerWatts: null }
      : { currentAmps: amps === 0 ? 0 : amps, powerWatts: watts === 0 ? 0 : watts })
  }
  if (!powerBalance.within(1e-9) || [...currentBalance.values()].some(b => !b.within(1e-12))) {
    return fail('unreliable')
  }
  return {
    status: 'solved',
    referenceNetId,
    diagnostics,
    readings: { voltageVolts, branches: Object.fromEntries(readings) },
  }
}
