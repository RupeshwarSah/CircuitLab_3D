import { assert, expect, test } from 'vitest'
import { board } from '../../src/board'
import type { CircuitDocument } from '../../src/contracts'
import { ledBrightness, solveCircuit } from '../../src/sim/led'
import { buildNetlist } from '../../src/sim/topology'
import { battery, bridge, circuit, divider, ledLoop, near, resistor, wire } from './fixtures'

function solve(document: CircuitDocument, revision = 1) {
  const netlist = buildNetlist(document, board)
  const result = solveCircuit(netlist, revision)
  expect(result.solveId).toBe(revision)

  function net(hole: string) {
    const id = netlist.netByHole[hole]
    assert(id !== undefined, hole)
    return id
  }

  function island(hole: string) {
    const circuit = netlist.circuits.find(c => c.nets.includes(net(hole)))
    assert(circuit !== undefined, hole)
    const answer = result.circuits.find(c => c.referenceNetId === circuit.referenceNetId)
    assert(answer !== undefined, hole)
    return answer
  }

  function readings(hole: string) {
    const answer = island(hole)
    assert(answer.status === 'solved', JSON.stringify(answer.diagnostics))
    return answer.readings
  }

  return { island, readings, volts: (hole: string) => readings(hole).voltageVolts[net(hole)] }
}

test('opening the return changes the midpoint and restoring it recovers signed power', () => {
  for (const [revision, closed] of [true, false, true].entries()) {
    const { readings, volts } = solve(divider(closed), revision + 1)
    near(volts('E11'), 0, 1e-9)
    near(volts('E5'), closed ? 2.5 : 5)
    const { V1, R1, R2 } = readings('E1').branches
    for (const load of [R1, R2]) {
      near(load?.currentAmps, closed ? 0.0025 : 0)
      near(load?.powerWatts, closed ? 0.00625 : 0)
    }
    near(V1?.currentAmps, closed ? -0.0025 : 0)
    near(V1?.powerWatts, closed ? -0.0125 : 0)
  }
})

test('unbalanced bridge conserves charge at every junction and power across all branches', () => {
  const { readings, volts } = solve(bridge(true))
  near(volts('E5'), 60 / 13)
  near(volts('E17'), 50 / 13)
  const branches = readings('A1').branches
  const current = (id: string) => {
    const value = branches[id]?.currentAmps
    assert(typeof value === 'number', id)
    return value
  }
  near(current('link'), 0.010 / 13)
  near(current('V') + current('L1') + current('R1'), 0, 1e-9)
  near(current('L1') - current('L2') - current('link'), 0, 1e-9)
  near(current('R1') - current('R2') + current('link'), 0, 1e-9)
  near(current('V') + current('L2') + current('R2'), 0, 1e-9)
  near(branches.V?.powerWatts, -1.1 / 13)
  const totalPower = Object.values(branches).reduce((sum, branch) => {
    assert(branch.powerWatts !== null)
    return sum + branch.powerWatts
  }, 0)
  near(totalPower, 0, 1e-6)
})

test('a direct source short invalidates only its own circuit', () => {
  const parts = [
    battery('V1', 'A1', 'A5', 5), resistor('R1', 'B1', 'B5'),
    battery('V2', 'A11', 'A15', 9), resistor('R2', 'B11', 'B15', 3000),
  ]
  const healthy = solve(circuit(parts))
  near(healthy.readings('D1').branches.R1?.currentAmps, 0.005)
  near(healthy.readings('D11').branches.R2?.currentAmps, 0.003)
  const fault = solve(circuit(parts, [wire('short', 'C1', 'C5')]), 2)
  expect(fault.island('D1')).toMatchObject({
    status: 'failed', diagnostics: expect.arrayContaining([expect.objectContaining({ code: 'source-short' })]),
  })
  expect(fault.island('D1').readings).toBeUndefined()
  near(fault.readings('D11').branches.R2?.currentAmps, 0.003)
})

test('equal ideal sources leave their current split unknown, unequal ones contradict', () => {
  const parallel = (volts: number) => solve(circuit([
    battery('V1', 'A1', 'A5', 5), battery('V2', 'B1', 'B5', volts), resistor('R', 'C1', 'C5'),
  ]))
  const equal = parallel(5)
  const { V1, V2, R } = equal.readings('D1').branches
  near(R?.currentAmps, 0.005)
  for (const source of [V1, V2]) {
    expect(source).toMatchObject({ currentAmps: null, powerWatts: null })
  }
  expect(equal.island('D1').diagnostics).toContainEqual(expect.objectContaining({ code: 'redundant-source' }))
  const conflict = parallel(6).island('D1')
  expect(conflict.status).toBe('failed')
  expect(conflict.readings).toBeUndefined()
  expect(conflict.diagnostics).toContainEqual(expect.objectContaining({ code: 'contradictory-source' }))
})

test.each([
  [290, 0.01, false],
  [140, 0.02, false],
  [90, 0.03, true],
] as const)('forward LED with %i Ω series resistance', (ohms, amps, overloaded) => {
  const { island, readings, volts } = solve(ledLoop(ohms))
  const { D1, R1 } = readings('D1').branches
  near(D1?.currentAmps, amps)
  near(R1?.currentAmps, amps)
  near(volts('D5'), 2 + 10 * amps)
  expect(ledBrightness(D1?.currentAmps)).toBeGreaterThan(0)
  expect(island('D1').diagnostics.some(d => d.code === 'led-overload')).toBe(overloaded)
})

test('a reversed LED only leaks through its 1 GΩ path and stays dark', () => {
  const { D1, R1 } = solve(ledLoop(290, true)).readings('D1').branches
  near(D1?.currentAmps, -5 / (1e9 + 290))
  near(R1?.currentAmps, 5 / (1e9 + 290))
  expect(ledBrightness(D1?.currentAmps)).toBe(0)
})
