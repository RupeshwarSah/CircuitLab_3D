import { expect, test } from 'vitest'
import { analyze, branchCurrent } from '../../src/lab/analysis'
import { parseSaveFile } from '../../src/storage/files'
import { referenceProject } from './fixture'

test('30 parts, 20 wires, two supplies and eight illuminated branches', () => {
  const { document } = parseSaveFile(referenceProject())
  expect(document.components).toHaveLength(30)
  expect(document.wires).toHaveLength(20)
  const solve = () => analyze(document, { mode: 'voltage', connection: 'probes', red: 'D2', black: 'D7' })
  const { measurement, simulation } = solve()
  expect(measurement).toMatchObject({ status: 'reading', value: 5 })
  expect(simulation.circuits).toHaveLength(2)
  // Four 10 mA branches per battery. One branch per side is switched off.
  for (const battery of ['top', 'bottom']) {
    expect(branchCurrent(simulation, battery)).toBeCloseTo(-0.04, 7)
  }

  if (process.env.LAB_BENCHMARK === '1') {
    for (let i = 0; i < 10; i++) solve()
    const samples = Array.from({ length: 101 }, () => {
      const start = performance.now()
      solve()
      return performance.now() - start
    }).sort((a, b) => a - b)
    console.log('Netlist, DC solution and voltage measurement in ms', { median: samples[50], p95: samples[95] })
    expect(samples[50]).toBeLessThan(16)
  }
})
