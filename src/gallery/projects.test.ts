import { expect, test } from 'vitest'
import { analyze } from '../lab/analysis'
import { transient, frequencyResponse } from '../sim/advanced'
import { projects } from './projects'

test.each(projects)('$name matches the laboratory prediction', ({ file, checks }) => {
  const doc = file.document
  expect(checks.length).toBeGreaterThan(0)
  for (const check of checks) {
    const { red, black, expected } = check
    let observed: number
    if (check.mode === 'dc') {
      const result = analyze(doc, { mode: 'voltage', connection: 'probes', red, black })
      const { measurement } = result
      if (measurement?.status !== 'reading') throw Error(JSON.stringify(result.simulation))
      observed = measurement.value
    } else if (check.mode === 'transient') {
      const acquisition = transient(doc, {
        duration: check.seconds,
        samples: 1001,
        probes: [{ red, black }],
      })
      expect(acquisition.diagnostics).toEqual([])
      observed = acquisition.traces[0]!.at(-1)!
    } else {
      const ac = frequencyResponse(doc, { frequencies: [check.hz], sourceId: 'AC1', probe: { red, black } })
      expect(ac.diagnostics).toEqual([])
      expect(ac.phaseDeg[0]).toBeCloseTo(check.phase, 3)
      observed = ac.magnitudeDb[0]!
    }
    expect(observed).toBeCloseTo(check.observed, 5)
    expect(observed).toBeCloseTo(expected, 2)
  }
})

test('all saved half and full adder truth-table rows', () => {
  for (const id of ['half-adder', 'full-adder']) {
    const { file, checks } = projects.find((project) => project.id === id)!
    const count = id === 'half-adder' ? 2 : 3
    for (let row = 0; row < 2 ** count; row++) {
      const bits = Array.from({ length: count }, (_, i) => (row >> i) & 1)
      const sum = bits.reduce((a, b) => a + b, 0)
      const components = file.document.components.map((part) =>
        part.kind === 'battery'
          ? { ...part, voltageVolts: 5 * bits[['VA', 'VB', 'VC'].indexOf(part.id)]! }
          : part,
      )
      checks.forEach(({ red, black }, pin) => {
        const { measurement } = analyze(
          { ...file.document, components },
          { mode: 'voltage', connection: 'probes', red, black },
        )
        expect(measurement).toMatchObject({ status: 'reading', value: 5 * ((sum >> pin) & 1) })
      })
    }
  }
})
