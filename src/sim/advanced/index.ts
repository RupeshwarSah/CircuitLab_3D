import { board } from '../../board'
import type { CircuitDocument } from '../../model/circuit'
import type { CircuitResult, Netlist } from '../contracts'
import { classifySources } from '../linear/sources'
import { buildNetlist } from '../topology'
import { compile, isSource, type Island } from './engine'

export const messages: Record<string, string> = {
  'analysis-limit': 'Circuit or acquisition too large. Reduce sample count or split the circuit.',
  'floating-node': 'Floating node or dependent ideal sources. Check the DC return and source wiring.',
  'missing-reference': 'Connect a supply. Active devices use the first supply negative as ground.',
  'source-short': 'Source terminals are shorted. Check wiring and meter placement.',
  'contradictory-source': 'Voltage source conflict. Check wiring and polarity.',
  'redundant-source': 'Ideal source loop. Remove the extra source or add series resistance.',
  'invalid-netlist': 'Invalid parameters. Check component values and pins.',
  'timer-oscillating': 'The timer has no stable DC state. Use the oscilloscope for its transient output.',
  'device-nonconvergence': 'Device states failed to converge. Check bias and feedback.',
  'unsupported-ac': 'AC sweep supports linear RLC networks only. Remove nonlinear parts from this circuit.',
  'unsupported-model': 'Unsupported electrical model.',
  unreliable: 'Numerically unreliable result. Check component values.',
}

function diagnosis(error: unknown) {
  return error instanceof Error && Object.hasOwn(messages, error.message) ? error.message : 'unreliable'
}

/** Distinguish genuine source conflicts from unreferenced nodes in mixed islands. */
function checkSources(island: Island) {
  const sources = island.branches
    .filter(isSource)
    .map((branch) =>
      branch.kind === 'device'
        ? { ...branch, kind: 'battery' as const, voltageVolts: branch.params.offset! }
        : branch,
    )
  if (sources.some((b) => b.from === b.to)) throw new Error('source-short')
  const { diagnostics } = classifySources(sources)
  if (diagnostics.length) throw new Error(diagnostics[0]!.code)
}

export function operatingPoint(island: Island): CircuitResult {
  const { referenceNetId, branches, nets } = island
  try {
    checkSources(island)
    const solution = compile(island, 'dc')({ mode: 'dc' })
    const voltageVolts = Object.fromEntries(nets.map((net) => [net, solution.voltage(net)]))
    const readings = Object.fromEntries(
      branches.map((b) => {
        const currentAmps = solution.current(b.id)
        const powerWatts =
          b.kind === 'device' && (Object.keys(b.pins).length > 2 || b.model === 'not')
            ? null
            : currentAmps * (solution.voltage(b.from) - solution.voltage(b.to))
        return [b.id, { currentAmps, powerWatts }]
      }),
    )
    const overload = branches.filter((b) => b.kind === 'led' && solution.current(b.id) > 0.02 + 1e-12)
    return {
      status: 'solved',
      referenceNetId,
      readings: { voltageVolts, branches: readings },
      diagnostics: overload.length
        ? [{ severity: 'warning', code: 'led-overload', componentIds: overload.map((b) => b.id) }]
        : [],
    }
  } catch (error) {
    return {
      status: 'failed',
      referenceNetId,
      diagnostics: [{ severity: 'error', code: diagnosis(error), componentIds: branches.map((b) => b.id) }],
    }
  }
}

export type Probe = { red: string; black: string } | { current: string }
type Solution = ReturnType<ReturnType<typeof compile>>

function resolve(netlist: Netlist, probe: Probe) {
  if ('current' in probe) {
    const island = netlist.circuits.find((c) => c.branches.some((b) => b.id === probe.current))
    return island && { island, read: (s: Solution, im = false) => s.current(probe.current, im) }
  }
  const red = netlist.netByHole[probe.red]
  const black = netlist.netByHole[probe.black]
  if (!red || !black) return
  const island = netlist.circuits.find((c) => c.nets.includes(red) && c.nets.includes(black))
  return island && { island, read: (s: Solution, im = false) => s.voltage(red, im) - s.voltage(black, im) }
}

interface Acquisition {
  duration: number
  samples: number
  probes: readonly Probe[]
}

/** Uniform sampling including both endpoints. Each requested island runs once. */
export function transient(document: CircuitDocument, { duration, samples, probes }: Acquisition) {
  const diagnostics: string[] = []
  const traces: (number[] | null)[] = probes.map(() => null)
  if (
    !Number.isInteger(samples) ||
    samples < 2 ||
    samples > 8193 ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    probes.length > 16
  )
    return {
      time: [] as number[],
      traces,
      diagnostics: ['Use a positive duration, 2–8193 samples and at most 16 probes.'],
    }
  const netlist = buildNetlist(document, board)
  const dt = duration / (samples - 1)
  const time = Array.from({ length: samples }, (_, i) => i * dt)
  const channels = probes.map((p) => resolve(netlist, p))
  channels.forEach((channel, i) => {
    if (!channel) diagnostics.push('Probe ' + (i + 1) + ' disconnected or missing a shared reference.')
  })
  for (const island of new Set(channels.map((ch) => ch?.island))) {
    if (!island) continue
    const active = channels.flatMap((ch, i) =>
      ch?.island === island ? [{ ...ch, i, values: [] as number[] }] : [],
    )
    try {
      checkSources(island)
      const solve = compile(island, 'time')
      for (const b of island.branches) {
        if (isSource(b) && b.kind === 'device' && b.params.frequency! * dt > 0.1)
          diagnostics.push(b.id + ' undersampled. Reduce the time scale to resolve the signal.')
      }
      for (const t of time) {
        // An infinitesimal first advance imposes the specified initial storage
        // state without conflicting ideal constraints on parallel C or series L.
        const s = solve({ mode: 'time', time: t, dt: t === 0 ? dt * 1e-6 : dt })
        for (const ch of active) ch.values.push(ch.read(s))
      }
      for (const ch of active) traces[ch.i] = ch.values
    } catch (error) {
      diagnostics.push(messages[diagnosis(error)]!)
    }
  }
  return { time, traces, diagnostics }
}

interface Sweep {
  frequencies: readonly number[]
  sourceId: string
  probe: Probe
}

/** Unit voltage excitation, all other independent AC voltages zero. */
export function frequencyResponse(document: CircuitDocument, { frequencies, sourceId, probe }: Sweep) {
  const fail = (message: string) => ({
    magnitudeDb: [] as number[],
    phaseDeg: [] as number[],
    diagnostics: [message],
  })
  const channel = resolve(buildNetlist(document, board), probe)
  if (!channel || !channel.island.branches.some((b) => b.id === sourceId && isSource(b)))
    return fail('Connect the source and output probe to one circuit.')
  if (
    !frequencies.length ||
    frequencies.length > 2048 ||
    frequencies.some((f) => !Number.isFinite(f) || f <= 0)
  )
    return fail('Provide 1–2048 positive frequencies in Hz.')
  try {
    checkSources(channel.island)
    const solve = compile(channel.island, 'ac')
    const magnitudeDb: number[] = []
    const phaseDeg: number[] = []
    for (const frequency of frequencies) {
      const s = solve({ mode: 'ac', sourceId, frequency })
      const re = channel.read(s)
      const im = channel.read(s, true)
      magnitudeDb.push(20 * Math.log10(Math.max(1e-15, Math.hypot(re, im))))
      phaseDeg.push((Math.atan2(im, re) * 180) / Math.PI)
    }
    return { magnitudeDb, phaseDeg, diagnostics: [] as string[] }
  } catch (error) {
    return fail(messages[diagnosis(error)]!)
  }
}
