import { registry, validParams } from '../../registry'
import type { Branch, Netlist } from '../contracts'
import { Matrix } from './matrix'
import { sequential } from './sequential'

export type Island = Netlist['circuits'][number]
type Device = Extract<Branch, { kind: 'device' }>
type Sample =
  | { mode: 'dc'; test?: { red: string; black: string; amps: number } }
  | { mode: 'time'; time: number; dt: number }
  | { mode: 'ac'; frequency: number; sourceId: string }
type Vector = Float64Array<ArrayBufferLike>
type Meter = (x: Vector, imaginary: boolean) => number
type State = { x: Vector; meter: Map<string, Meter> }

export function isSource(branch: Branch) {
  return (
    branch.kind === 'battery' ||
    branch.kind === 'meterSource' ||
    (branch.kind === 'device' && (branch.model === 'generator' || branch.model === 'ac'))
  )
}

function signal(branch: Device, time: number) {
  const p = branch.params
  // Keep exact sample boundaries on the correct side of a pulse edge.
  const raw = time * p.frequency!
  const discontinuous = p.waveform === 1 || p.waveform === 3
  const cycles = discontinuous ? raw + 4 * Number.EPSILON * Math.max(raw, 1) : raw
  const phase = cycles - Math.floor(cycles)
  let normalized: number
  switch (p.waveform ?? 0) {
    case 0:
      normalized = Math.sin(phase * 2 * Math.PI)
      break
    case 1:
      normalized = phase < p.duty! ? 1 : -1
      break
    case 2:
      normalized = 1 - 4 * Math.abs(phase - 0.5)
      break
    case 3:
      normalized = phase < p.duty! ? 1 : 0
      break
    default:
      throw new Error('invalid-netlist')
  }
  return p.offset! + p.amplitude! * normalized
}

/** Compile the island's fixed node/source indices once per acquisition. */
export function compile(island: Island, mode: Sample['mode']) {
  const { referenceNetId: ground, branches } = island
  const nodes = island.nets.filter((net) => net !== ground)
  const node = new Map(nodes.map((net, i) => [net, i]))
  const sources = branches.filter(
    (b) => isSource(b) || (mode === 'dc' && b.kind === 'device' && b.model === 'inductor'),
  )
  const source = new Map(sources.map((b, i) => [b.id, i + nodes.length]))
  const n = nodes.length + sources.length
  if (n > (mode === 'dc' ? 180 : 64)) throw new Error('analysis-limit')
  const at = (net: string) => {
    if (net === ground) return -1
    const i = node.get(net)
    if (i === undefined) throw new Error('invalid-netlist')
    return i
  }
  const voltage = (x: Vector, net: string, imaginary = false) =>
    net === ground ? 0 : x[at(net) + (imaginary ? n : 0)]!
  const ac = mode === 'ac'
  let nonlinear = false
  for (const b of branches) {
    if (b.kind === 'device') {
      if (!validParams(b.model, b.params)) throw new Error('invalid-netlist')
      if (!registry[b.model].modes.includes('ac')) {
        nonlinear = true
        if (ac) throw new Error('unsupported-ac')
        if (
          !['diode', 'zener', 'npn', 'pnp', 'nmos'].includes(b.model) &&
          !branches.some((s) => s.kind !== 'meterSource' && isSource(s))
        )
          throw new Error('missing-reference')
      }
    }
    if (b.kind === 'resistor' && !(b.resistanceOhms > 0 && Number.isFinite(b.resistanceOhms)))
      throw new Error('invalid-netlist')
    if (b.kind === 'led') {
      nonlinear = true
      if (ac) throw new Error('unsupported-ac')
    }
    if (isSource(b) && b.from === b.to) throw new Error('source-short')
  }
  const memory = sequential(branches)
  let previous: State | undefined
  function assemble(sample: Sample, guess: Vector, first: boolean): State {
    const m = new Matrix(n, ac)
    const meter = new Map<string, Meter>()
    const omega = sample.mode === 'ac' ? 2 * Math.PI * sample.frequency : 0
    const v = (a: string, b: string) => voltage(guess, a) - voltage(guess, b)
    // KCL contribution of a controlled current g*(V(c)-V(d)) + i from a to b.
    function controlled(
      a: string,
      b: string,
      c: string,
      d: string,
      g: number,
      i: number,
      susceptance = 0,
    ): Meter {
      m.coefficient(at(a), at(c), g, susceptance)
      m.coefficient(at(a), at(d), -g, -susceptance)
      m.coefficient(at(b), at(c), -g, -susceptance)
      m.coefficient(at(b), at(d), g, susceptance)
      m.rhs(at(a), -i)
      m.rhs(at(b), i)
      return (x, imag) => {
        const real = voltage(x, c) - voltage(x, d)
        if (!ac) return real * g + i
        const im = voltage(x, c, true) - voltage(x, d, true)
        return imag ? im * g + real * susceptance : real * g - im * susceptance
      }
    }
    function admittance(a: string, b: string, g: number, i = 0, susceptance = 0) {
      return controlled(a, b, a, b, g, i, susceptance)
    }
    function stamp(branch: Branch): Meter {
      const { from: a, to: b, id } = branch
      const k = source.get(id)
      if (k !== undefined) {
        let volts = 0
        if (sample.mode === 'ac') volts = id === sample.sourceId ? 1 : 0
        else if (branch.kind === 'battery') volts = branch.voltageVolts
        else if (branch.kind === 'device' && isSource(branch)) {
          volts = sample.mode === 'dc' ? branch.params.offset! : signal(branch, sample.time)
        }
        m.coefficient(at(a), k, 1)
        m.coefficient(at(b), k, -1)
        m.coefficient(k, at(a), 1)
        m.coefficient(k, at(b), -1)
        m.rhs(k, volts)
        return (x, im) => x[k + (im ? n : 0)]!
      }
      function diode(knee: number, r: number, breakdown = Infinity) {
        const drop = v(a, b)
        if (drop > knee) return admittance(a, b, 1 / r, -knee / r)
        if (drop < -breakdown) return admittance(a, b, 1 / 5, breakdown / 5)
        return admittance(a, b, 1e-9)
      }
      if (branch.kind === 'resistor') return admittance(a, b, 1 / branch.resistanceOhms)
      if (branch.kind === 'led') return diode(branch.forwardVoltageVolts, 10)
      if (branch.kind !== 'device') throw new Error('invalid-netlist')
      const { model, pins, params: p } = branch
      switch (model) {
        case 'potentiometer': {
          const total = p.resistance!
          admittance(pins.w!, b, 1 / Math.max(1e-5, total * (1 - p.position!)))
          return admittance(a, pins.w!, 1 / Math.max(1e-5, total * p.position!))
        }
        case 'capacitor': {
          if (sample.mode !== 'time') return admittance(a, b, 0, 0, omega * p.capacitance!)
          const g = p.capacitance! / sample.dt
          const old = previous ? voltage(previous.x, a) - voltage(previous.x, b) : p.initialVoltage!
          return admittance(a, b, g, -g * old)
        }
        case 'inductor': {
          if (sample.mode === 'ac') return admittance(a, b, 0, 0, -1 / (omega * p.inductance!))
          if (sample.mode !== 'time') throw new Error('invalid-netlist')
          const old = previous ? previous.meter.get(id)!(previous.x, false) : p.initialCurrent!
          return admittance(a, b, sample.dt / p.inductance!, old)
        }
        case 'diode':
        case 'zener':
          return diode(p.forwardVoltage!, 2, p.breakdown)
        case 'npn':
        case 'pnp': {
          // PWL transfer with finite output resistance in saturation. Current
          // is expressed as entering the collector for both polarities.
          const sign = model === 'pnp' ? -1 : 1
          const base = pins.b!
          const threshold = p.vbe!
          const gm = p.beta! / 500
          const overdrive = sign * v(base, b) - threshold
          if (overdrive <= 0) {
            admittance(base, b, 1e-9)
            return admittance(a, b, 1e-9)
          }
          admittance(base, b, 1 / 500, (-sign * threshold) / 500)
          if ((sign * v(a, b)) / 5 < gm * overdrive) return admittance(a, b, 1 / 5)
          return controlled(a, b, base, b, gm, -sign * threshold * gm)
        }
        case 'nmos': {
          // Long-channel square law. Linearize channel current about the
          // previous estimate, swapping source and drain for reverse Vds.
          const [d, s, sign] = v(a, b) >= 0 ? ([a, b, 1] as const) : ([b, a, -1] as const)
          const gate = pins.g!
          const vgs = v(gate, s)
          const vds = v(d, s)
          const u = vgs - p.threshold!
          if (u <= 0) return admittance(a, b, 1e-9)
          const k = p.gain!
          const gm = k * Math.min(vds, u)
          const gds = k * Math.max(u - vds, 0)
          const current = gm * (u - 0.5 * Math.min(vds, u))
          const channel = admittance(d, s, gds)
          const drive = controlled(d, s, gate, s, gm, current - gm * vgs - gds * vds)
          return (x, im) => sign * (channel(x, im) + drive(x, im))
        }
        case 'opamp':
        case 'comparator': {
          const gain = p.gain!
          const demand = gain * v(a, b)
          const out = pins.out!
          // Output driver is a Thevenin source with 10 ohm resistance.
          // Start each step on the linear segment so a follower leaving
          // saturation can settle without cycling between the two rails.
          if (!first && Math.abs(demand) >= p.rail!)
            return admittance(out, ground, 0.1, -0.1 * Math.sign(demand) * p.rail!)
          const load = admittance(out, ground, 0.1)
          const drive = controlled(out, ground, a, b, -0.1 * gain, 0)
          return (x, im) => load(x, im) + drive(x, im)
        }
        case 'timer':
        case 'dflip':
        case 'counter': {
          const q = memory.output(id)
          if (model === 'timer' && !q) admittance(b, ground, 1 / 5)
          return admittance(pins.out!, ground, 0.1, q ? -0.1 * p.high! : 0)
        }
        case 'and':
        case 'or':
        case 'xor':
        case 'not': {
          const high = p.high!
          const left = v(a, ground) > high / 2
          const right = model !== 'not' && v(b, ground) > high / 2
          const value =
            model === 'not'
              ? !left
              : model === 'and'
                ? left && right
                : model === 'or'
                  ? left || right
                  : left !== right
          return admittance(pins.out!, ground, 0.1, value ? -0.1 * high : 0)
        }
        default:
          throw new Error('unsupported-model')
      }
    }
    for (const b of branches) meter.set(b.id, stamp(b))
    if (sample.mode === 'dc' && sample.test) {
      m.rhs(at(sample.test.red), sample.test.amps)
      m.rhs(at(sample.test.black), -sample.test.amps)
    }
    return { x: m.solve(sample.mode === 'dc'), meter }
  }
  function settle(sample: Sample, initial?: State) {
    let guess: Vector = initial?.x ?? new Float64Array(n)
    for (let step = 0; step < 32; step++) {
      const state = assemble(sample, guess, step === 0)
      if (
        !nonlinear ||
        (step > 0 && state.x.every((x, i) => Math.abs(x - guess[i]!) <= 1e-10 * (1 + Math.abs(x))))
      ) {
        return state
      }
      guess = state.x
    }
    throw new Error('device-nonconvergence')
  }
  const read = (state: State) => (net: string) => voltage(state.x, net)
  return function solve(sample: Sample) {
    // During transients the timing capacitor controls the *next* step.
    if (previous && sample.mode === 'time') memory.timers(read(previous))
    let state = settle(sample, previous)
    if (sample.mode === 'dc') {
      // A DC fixed point must agree with the comparator state. A correctly
      // wired 555 astable instead alternates discharge on/off forever.
      for (let pass = 0; memory.timers(read(state)); pass++) {
        if (pass >= 8) throw new Error('timer-oscillating')
        state = settle(sample, state)
      }
    } else if (sample.mode === 'time') {
      if (!previous && memory.timers(read(state))) state = settle(sample, state)
      // All registers sample simultaneously. Re-solve loads with the new
      // outputs, without taking a second capacitor or inductor time step.
      if (memory.registers(read(state))) state = settle(sample, state)
    }
    previous = state
    return {
      voltage: (net: string, im = false) => voltage(state.x, net, im),
      current: (id: string, im = false) => state.meter.get(id)!(state.x, im),
    }
  }
}
