import type { Component, Wire } from '../../src/model/circuit'
import type { SaveFile } from '../../src/storage/contracts'

// Two isolated supplies, each feeding five parallel resistor + LED branches.
// Four branches per supply have an SPST. All use the same half of each rail.
export function referenceProject(): SaveFile {
  const components: Component[] = []
  const wires: Wire[] = []
  for (const side of ['top', 'bottom']) {
    const top = side === 'top'
    const supply = top ? 1 : 50
    const [a, b, c, d, e] = top ? 'ABCDE' : 'JIHGF'
    components.push({
      id: side, kind: 'battery', voltageVolts: 5, rotationDeg: 0,
      pins: { positive: `${side}.plus.${supply}`, negative: `${side}.minus.${supply}` },
    })
    for (let branch = 0; branch < 5; branch++) {
      const x = (top ? 2 : 32) + 6 * branch
      const rail = (top ? 2 : 26) + 5 * branch
      const switched = branch < 4
      components.push({
        kind: 'resistor', id: `R${x}`, rotationDeg: 0, resistanceOhms: 290,
        pins: { a: `${a}${x}`, b: `${a}${x + 4}` },
      }, {
        kind: 'led', id: `L${x}`, rotationDeg: 0, forwardVoltageVolts: 2,
        pins: { anode: `${c}${x + 4}`, cathode: `${c}${x + 5}` },
      })
      if (switched) components.push({
        kind: 'switch', id: `S${x}`, rotationDeg: 0, closed: branch !== 2,
        pins: { a: `${e}${x + 5}`, b: `${e}${x + 7}` },
      })
      wires.push({
        id: `V${x}`, start: `${side}.plus.${rail}`, end: `${b}${x}`, color: '#ee413c', bends: [],
      }, {
        id: `G${x}`, start: `${d}${x + (switched ? 7 : 5)}`, end: `${side}.minus.${rail + 1}`,
        color: '#394958', bends: [],
      })
    }
  }
  return {
    schemaVersion: 1, id: 'benchmark', name: 'Reference board', experiment: null,
    updatedAtIso: '2026-12-26T00:00:00Z',
    document: { schemaVersion: 1, boardLayoutId: 'bb830', components, wires },
  }
}
