import { expect, it } from 'vitest'
import { board } from '../../board'
import { validateDocument } from '../../model'
import type { Component, CircuitDocument, Device } from '../../model/circuit'
import { defaults } from '../../registry'
import { buildNetlist } from '../topology'
import { solveCircuit } from '../led'
import { measure } from '../meter'
import { frequencyResponse, transient } from '.'

// Most solver fixtures specify connectivity only. The RC fixture also
// exercises the real board spacing and editor's document validation.
function circuit(...components: Component[]): CircuitDocument {
  return { schemaVersion: 1, boardLayoutId: board.id, components, wires: [] }
}
function device(
  model: Device['model'],
  pins: Record<string, string>,
  params: Record<string, number> = {},
  id: string = model,
): Device {
  return { kind: 'device', id, model, rotationDeg: 0, pins, params: { ...defaults(model), ...params } }
}
function battery(positive: string, negative: string, voltageVolts = 5, id = 'V'): Component {
  return { id, kind: 'battery', rotationDeg: 0, pins: { positive, negative }, voltageVolts }
}
function resistor(a: string, b: string, resistanceOhms = 1000, id = 'R'): Component {
  return { id, kind: 'resistor', rotationDeg: 0, pins: { a, b }, resistanceOhms }
}
function dc(document: CircuitDocument, red: string, black: string) {
  const netlist = buildNetlist(document, board)
  const result = solveCircuit(netlist, 1)
  const value = measure(netlist, result, { mode: 'voltage', connection: 'probes', red, black })
  expect(value.status).toBe('reading')
  if (value.status === 'reading') return value.value
  throw new Error(JSON.stringify(result))
}
function rc(capacitance: number, initialVoltage = 0, voltage = 5) {
  return circuit(
    battery('A1', 'A6', voltage),
    resistor('B1', 'B5'),
    device('capacitor', { a: 'C5', b: 'C6' }, { capacitance, initialVoltage }),
  )
}
const probe = { red: 'D5', black: 'D6' }
it('charges and discharges a 100 µF capacitor at 1 kΩ (τ = 100 ms)', () => {
  for (const charging of [true, false]) {
    const doc = charging ? rc(100e-6) : rc(100e-6, 5, 0)
    expect(validateDocument(doc, board)).toBeNull()
    expect(dc(doc, 'D5', 'D6')).toBe(charging ? 5 : 0)
    const t = transient(doc, { duration: 0.5, samples: 1001, probes: [probe, { current: 'R' }] })
    expect(t.diagnostics).toEqual([])
    expect(t.time[200]).toBeCloseTo(0.1, 10)
    for (const i of [0, 100, 200, 400, 1000]) {
      const decay = 5 * Math.exp(-t.time[i]! / 0.1)
      expect(Math.abs(t.traces[0]![i]! - (charging ? 5 - decay : decay))).toBeLessThan(0.005)
      expect(t.traces[1]![i]).toBeCloseTo(((charging ? 1 : -1) * decay) / 1000, 5)
    }
  }
})
it('returns signed current at the meter inserted into a V2 pin', () => {
  const doc = circuit(
    battery('A1', 'A3'),
    device('potentiometer', { a: 'B1', w: 'B2', b: 'B3' }, { position: 0.25 }),
  )
  expect(dc(doc, 'C2', 'C3')).toBeCloseTo(3.75)
  const connection = { connection: 'insertion', pin: { componentId: 'potentiometer', pin: 'b' } } as const
  const netlist = buildNetlist(doc, board, connection)
  const result = solveCircuit(netlist, 2)
  expect(measure(netlist, result, { mode: 'current', ...connection })).toMatchObject({
    status: 'reading',
    value: expect.closeTo(-0.0005, 10),
  })
})
it('solves a 10 mH RL step at 1 kΩ including DC and current probe polarity', () => {
  const doc = circuit(battery('A1', 'A7'), resistor('B1', 'B5'), device('inductor', { a: 'C5', b: 'C7' }))
  expect(dc(doc, 'D5', 'D7')).toBeCloseTo(0)
  const t = transient(doc, { duration: 50e-6, samples: 1001, probes: [{ current: 'inductor' }] })
  expect(t.traces[0]![200]).toBeCloseTo(0.005 * (1 - 1 / Math.E), 5)
})
it('solves RC cutoff, phase and roll-off from complex admittances', () => {
  const f = 1 / (2 * Math.PI * 1e3 * 1e-6)
  expect(f).toBeCloseTo(159.15, 2)
  const sweep = frequencyResponse(rc(1e-6), { frequencies: [f / 10, f, f * 10], sourceId: 'V', probe })
  expect(sweep.diagnostics).toEqual([])
  expect(sweep.magnitudeDb[1]).toBeCloseTo(-3.0103, 4)
  expect(sweep.phaseDeg[1]).toBeCloseTo(-45)
  expect(sweep.magnitudeDb[2]).toBeCloseTo(-20.043, 3)
  expect(sweep.magnitudeDb[0]).toBeCloseTo(-0.043, 3)
})
it('resonates at 1/(2π√LC) with series current equal to 1/R', () => {
  const doc = circuit(
    battery('A1', 'A7'),
    resistor('B1', 'B5', 10),
    device('inductor', { a: 'C5', b: 'C6' }),
    device('capacitor', { a: 'D6', b: 'D7' }),
  )
  const f = 1 / (2 * Math.PI * Math.sqrt(1e-6 * 0.01))
  const sweep = frequencyResponse(doc, {
    frequencies: [f / 2, f, f * 2],
    sourceId: 'V',
    probe: { current: 'inductor' },
  })
  expect(sweep.magnitudeDb[1]).toBeCloseTo(-20)
  expect(sweep.phaseDeg[1]).toBeCloseTo(0)
  expect(sweep.magnitudeDb[0]).toBeCloseTo(sweep.magnitudeDb[2]!)
  expect(sweep.magnitudeDb[0]).toBeLessThan(-40)
})
it('acquires two connected signals and removes an isolated probe', () => {
  for (const frequency of [1000, 2000]) {
    const doc = circuit(device('generator', { a: 'A1', b: 'A3' }, { frequency }), resistor('B1', 'B3'))
    const t = transient(doc, {
      duration: 0.002,
      samples: 401,
      probes: [{ red: 'C1', black: 'D3' }, { current: 'R' }, { red: 'C1', black: 'A9' }],
    })
    expect(t.traces[2]).toBeNull()
    expect(t.diagnostics[0]).toContain('disconnected')
    const peaks = t.traces[0]!.flatMap((v, i) => (v > 0.999999 ? [t.time[i]!] : []))
    expect(peaks[1]! - peaks[0]!).toBeCloseTo(1 / frequency, 10)
    expect(Math.max(...t.traces[1]!)).toBeCloseTo(1e-3, 10)
  }
})
it('supports square, triangle, pulse, sine AC source and DC offset', () => {
  const pins = { a: 'A1', b: 'A3' }
  for (const [model, waveform, expected] of [
    ['generator', 1, [3, -1, -1, -1, 3]],
    ['generator', 2, [-1, 1, 3, 1, -1]],
    ['generator', 3, [3, 1, 1, 1, 3]],
    ['ac', 0, [1, 3, 1, -1, 1]],
  ] as const) {
    const doc = circuit(
      device(model, pins, {
        amplitude: 2,
        offset: 1,
        ...(model === 'generator' ? { waveform, duty: 0.2 } : {}),
      }),
    )
    expect(dc(doc, 'C1', 'C3')).toBeCloseTo(1)
    const t = transient(doc, { duration: 0.001, samples: 101, probes: [{ red: 'B1', black: 'B3' }] })
    expected.forEach((y, i) => expect(t.traces[0]![25 * i]).toBeCloseTo(y))
  }
})
it('checks forward and reverse conduction, including Zener regulation', () => {
  for (const [model, volts, current] of [
    ['diode', 5, 4.3 / 1002],
    ['diode', -5, -5 / (1e9 + 1000)],
    ['zener', -10, -4.9 / 1005],
  ] as const) {
    const doc = circuit(
      battery('A1', 'A8', volts),
      resistor('B1', 'B5'),
      device(model, { a: 'C5', b: 'C8' }),
    )
    expect(dc(doc, 'D1', 'D5') / 1000).toBeCloseTo(current, 10)
  }
})
it('solves finite beta bipolar active and saturated regions in both polarities', () => {
  for (const model of ['npn', 'pnp'] as const) {
    const sign = model === 'npn' ? 1 : -1
    for (const r of [1000, 200000]) {
      const doc = circuit(
        battery('A1', 'A4', sign * 5),
        resistor('B1', 'B2'),
        resistor('C1', 'C3', r, 'RB'),
        device(model, { c: 'D2', b: 'D3', e: 'D4' }),
      )
      expect(dc(doc, 'E1', 'E2') / 1000).toBeCloseTo(sign * Math.min(5 / 1005, (100 * 4.3) / (r + 500)), 9)
    }
  }
})
it('uses NMOS threshold and square-law saturation current', () => {
  for (const vg of [1, 2.2]) {
    const doc = circuit(
      battery('A1', 'A4'),
      resistor('B1', 'B2'),
      battery('C3', 'C4', vg, 'VG'),
      device('nmos', { d: 'D2', g: 'D3', s: 'D4' }),
    )
    expect(dc(doc, 'E1', 'E2') / 1000).toBeCloseTo(0.05 * Math.max(vg - 2, 0) ** 2, 7)
  }
})
it('solves closed-loop amplifier and limits comparator output to rails', () => {
  const feedback = device('opamp', { plus: 'B1', minus: 'B2', out: 'C2' })
  expect(dc(circuit(battery('A1', 'A3'), feedback), 'D2', 'D3')).toBeCloseTo((5 * 1e5) / (1e5 + 1), 8)
  for (const v of [-1, 1]) {
    const doc = circuit(
      battery('A1', 'A2', v),
      device('comparator', { plus: 'B1', minus: 'B2', out: 'B3' }),
    )
    expect(dc(doc, 'D3', 'D2')).toBeCloseTo(12 * v)
  }
})
it('checks all truth-table rows for AND, OR, XOR and NOT', () => {
  for (const a of [0, 5])
    for (const b of [0, 5]) {
      for (const [model, value] of [
        ['and', a && b],
        ['or', a || b],
        ['xor', a ^ b],
        ['not', 5 - a],
      ] as const) {
        const doc = circuit(
          battery('A1', 'A4', a),
          battery('A2', 'B4', b, 'VB'),
          device(model, { a: 'C1', out: 'C3', ...(model === 'not' ? {} : { b: 'C2' }) }),
        )
        expect(dc(doc, 'E3', 'E4')).toBe(value)
      }
    }
})
it('signals floating, conflicting, invalid, unsupported and unstable circuits', () => {
  const error = (doc: CircuitDocument) =>
    solveCircuit(buildNetlist(doc, board), 1).circuits[0]!.diagnostics[0]!.code
  expect(error(circuit(device('capacitor', { a: 'A1', b: 'A2' })))).toBe('floating-node')
  expect(error(circuit(device('ac', { a: 'A1', b: 'B1' })))).toBe('source-short')
  expect(error(circuit(device('ac', { a: 'A1', b: 'A2' }), battery('B1', 'B2')))).toBe(
    'contradictory-source',
  )
  expect(error(circuit(device('inductor', { a: 'A1', b: 'A2' }, { inductance: -1 })))).toBe(
    'invalid-netlist',
  )
  const doc = circuit(battery('A1', 'A6'), device('not', { a: 'B5', out: 'C5' }), resistor('D1', 'D5', 1e5))
  expect(error(doc)).toBe('device-nonconvergence')
  expect(frequencyResponse(doc, { probe, sourceId: 'V', frequencies: [1] }).diagnostics[0]).toContain(
    'linear',
  )
})

it('rectifies both half cycles through a four-diode bridge', () => {
  const doc = circuit(
    device('ac', { a: 'A1', b: 'A2' }, { amplitude: 10 }),
    device('diode', { a: 'B1', b: 'B3' }, {}, 'D1'),
    device('diode', { a: 'C2', b: 'C3' }, {}, 'D2'),
    device('diode', { a: 'D4', b: 'D1' }, {}, 'D3'),
    device('diode', { a: 'E4', b: 'E2' }, {}, 'D4'),
    resistor('A3', 'A4'),
  )
  const t = transient(doc, { duration: 0.001, samples: 201, probes: [{ red: 'C3', black: 'C4' }] })
  expect(t.diagnostics).toEqual([])
  for (const i of [50, 150]) expect(t.traces[0]![i]).toBeCloseTo(((10 - 1.4) * 1000) / 1004, 4)
  expect(t.traces[0]![100]).toBeCloseTo(0, 5)
})

it('drives a loaded NMOS into its triode region', () => {
  const doc = circuit(
    battery('A1', 'A4'),
    resistor('B1', 'B2'),
    battery('C3', 'C4', 5, 'VG'),
    device('nmos', { d: 'D2', g: 'D3', s: 'D4' }),
  )
  const vds = dc(doc, 'E2', 'E4')
  expect(vds).toBeGreaterThan(0)
  expect(vds).toBeLessThan(3)
  expect((5 - vds) / 1000).toBeCloseTo(0.1 * (3 * vds - 0.5 * vds * vds), 9)
})

it('rejects a floating logic input and follows a connected square wave', () => {
  const source = device('generator', { a: 'A1', b: 'A2' }, { amplitude: 2.5, offset: 2.5, waveform: 1 })
  const acquire = (a: string) =>
    transient(circuit(source, device('not', { a, out: 'C3' })), {
      duration: 0.002,
      samples: 201,
      probes: [{ red: 'E3', black: 'D2' }],
    })
  expect(acquire('B1').traces[0]![25]).toBe(0)
  expect(acquire('B1').traces[0]![75]).toBe(5)
  expect(acquire('B4').traces[0]).toBeNull()
})

it('measures an isolated potentiometer under ohmmeter test current', () => {
  const doc = circuit(device('potentiometer', { a: 'A1', w: 'A2', b: 'A3' }, { position: 0.3 }))
  const netlist = buildNetlist(doc, board)
  const result = solveCircuit(netlist, 1)
  for (const [black, target] of [
    ['C1', 3000],
    ['C3', 7000],
  ] as const) {
    expect(
      measure(netlist, result, { mode: 'resistance', connection: 'probes', red: 'C2', black }),
    ).toMatchObject({ status: 'reading', value: expect.closeTo(target, 7) })
  }
})

it('recovers a voltage follower after clipping on each rail', () => {
  const doc = circuit(
    device('ac', { a: 'A1', b: 'A3' }, { amplitude: 16 }),
    device('opamp', { plus: 'B1', minus: 'B2', out: 'C2' }),
  )
  const t = transient(doc, { duration: 0.001, samples: 201, probes: [{ red: 'D2', black: 'D3' }] })
  expect(t.diagnostics).toEqual([])
  expect(t.traces[0]![50]).toBeCloseTo(12)
  expect(t.traces[0]![100]).toBeCloseTo(0)
  expect(t.traces[0]![150]).toBeCloseTo(-12)
  expect(t.traces[0]![200]).toBeCloseTo(0)
})

it('supports independent channels on separate islands even if one source is shorted', () => {
  const doc = circuit(device('ac', { a: 'A1', b: 'A3' }), device('generator', { a: 'A5', b: 'B5' }))
  const t = transient(doc, {
    duration: 0.01,
    samples: 4001,
    probes: [
      { red: 'D1', black: 'D3' },
      { red: 'D5', black: 'A5' },
    ],
  })
  expect(t.diagnostics[0]).toContain('shorted')
  expect(t.traces[0]![100]).toBeCloseTo(1)
  expect(t.traces[1]).toBeNull()
})

it('times a 555 astable from external R1, R2 and C, with no DC equilibrium', () => {
  const c = 100e-9,
    r1 = 10_000,
    r2 = 10_000
  const doc = circuit(
    battery('A1', 'A6'),
    resistor('B1', 'B4', r1, 'R1'),
    resistor('C4', 'C3', r2, 'R2'),
    device('capacitor', { a: 'D3', b: 'D6' }, { capacitance: c }),
    device('timer', { a: 'A3', b: 'A4', out: 'A5' }),
  )
  const dcResult = solveCircuit(buildNetlist(doc, board), 1).circuits[0]!
  expect(dcResult.diagnostics[0]?.code).toBe('timer-oscillating')
  const t = transient(doc, { duration: 0.008, samples: 4001, probes: [probe, { red: 'E3', black: 'E6' }] })
  expect(t.diagnostics).toEqual([])
  const q = t.traces[0]!,
    timing = t.traces[1]!
  const changes = q.flatMap((x, i) => (i > 0 && x !== q[i - 1] ? [i] : []))
  expect(q[0]).toBe(5)
  expect(changes.length).toBeGreaterThanOrEqual(5)
  for (const i of changes) {
    expect(Math.abs(timing[i - 1]! - (q[i] === 5 ? 5 / 3 : 10 / 3))).toBeLessThan(0.01)
  }
  const [fall, rise, fallAgain] = changes.map((i) => t.time[i]!)
  expect(Math.abs(fall! - Math.log(3) * (r1 + r2) * c)).toBeLessThan(5e-6)
  // During low, the discharge transistor grounds b through 5 Ω.
  const parallel = (5 * r1) / (5 + r1),
    bias = (5 * 5) / (5 + r1)
  const low = (r2 + parallel) * c * Math.log((10 / 3 - bias) / (5 / 3 - bias))
  expect(Math.abs(rise! - fall! - low)).toBeLessThan(6e-6)
  expect(Math.abs(fallAgain! - rise! - Math.LN2 * (r1 + r2) * c)).toBeLessThan(6e-6)
})

it('finds a static 555 latch solution with an externally fixed timing input', () => {
  for (const supply of [1, 4]) {
    const doc = circuit(
      battery('A1', 'A4', supply),
      resistor('B1', 'B2'),
      device('timer', { a: 'C1', b: 'C2', out: 'C3' }),
    )
    expect(dc(doc, 'D3', 'D4')).toBeCloseTo(supply === 1 ? 5 : 0)
    expect(dc(doc, 'D2', 'D4')).toBeCloseTo(supply === 1 ? supply : (supply * 5) / 1005)
  }
})

const clockSource = device('generator', { a: 'A2', b: 'A6' }, { amplitude: 5, waveform: 3 })
it('samples D on rising clock edges and holds between them', () => {
  const doc = circuit(
    clockSource,
    device('generator', { a: 'A1', b: 'B6' }, { amplitude: 5, waveform: 3, frequency: 400 }, 'Data'),
    device('dflip', { a: 'C1', b: 'C2', out: 'C5' }),
  )
  const capture = () => transient(doc, { duration: 0.004, samples: 401, probes: [probe] })
  const t = capture()
  expect(t.diagnostics).toEqual([])
  // D is high at 1 ms, low at 2 ms, high at 3 ms. CLK starts high.
  expect([0, 99, 100, 125, 199, 200, 299, 300, 399, 400].map((i) => t.traces[0]![i])).toEqual([
    0, 0, 5, 5, 5, 0, 0, 5, 5, 0,
  ])
  expect(capture().traces).toEqual(t.traces)
})
it('updates a D register pair simultaneously on a shared clock', () => {
  const doc = circuit(
    clockSource,
    battery('A1', 'B6'),
    device('dflip', { a: 'C1', b: 'C2', out: 'C3' }, {}, 'D1'),
    device('dflip', { a: 'D3', b: 'D2', out: 'D5' }, {}, 'D2'),
  )
  const t = transient(doc, { duration: 0.003, samples: 301, probes: [{ red: 'E3', black: 'E6' }, probe] })
  expect(t.traces[0]![100]).toBe(5)
  expect(t.traces[1]![100]).toBe(0)
  expect(t.traces[1]![200]).toBe(5)
})
it('divides by 2N rising edges and resets the count asynchronously', () => {
  const counter = device('counter', { a: 'B2', b: 'B1', out: 'B5' }, { halfPeriod: 2 })
  const capture = (reset: Component) =>
    transient(circuit(clockSource, reset, counter), { duration: 0.006, samples: 601, probes: [probe] })
  const divided = capture(battery('A1', 'B6', 0))
  expect(divided.diagnostics).toEqual([])
  expect([0, 100, 199, 200, 300, 399, 400, 599, 600].map((i) => divided.traces[0]![i])).toEqual([
    0, 0, 0, 5, 5, 5, 0, 0, 5,
  ])
  // Active high from 2.5 to 2.75 ms, between clock edges.
  const reset = capture(
    device(
      'generator',
      { a: 'A1', b: 'B6' },
      { frequency: 400, waveform: 3, duty: 0.1, amplitude: 5 },
      'Reset',
    ),
  )
  expect([200, 249, 250, 300, 399, 400, 500, 600].map((i) => reset.traces[0]![i])).toEqual([
    5, 5, 0, 0, 0, 5, 0, 0,
  ])
})

it('distinguishes a sine starting at threshold from a clock already high', () => {
  const clock = device('ac', { a: 'A2', b: 'A6' }, { amplitude: 2.5, offset: 2.5 })
  const counter = device('counter', { a: 'B2', b: 'B6', out: 'B5' })
  const t = transient(circuit(clock, counter), { duration: 0.001, samples: 101, probes: [probe] })
  expect(t.traces[0]!.slice(0, 2)).toEqual([0, 5])
})
