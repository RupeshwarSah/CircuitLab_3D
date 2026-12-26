import type { CircuitDocument, Wire } from './contracts'
import { board } from './board'

function jumper(id: number, start: string, end: string, color: string): Wire {
  return { id: 'W' + id, start, end, color, bends: [] }
}

// A live, editable circuit. Both branches run through the same switch.
export const demo: CircuitDocument = {
  schemaVersion: 1,
  boardLayoutId: board.id,
  components: [
    {
      id: 'V1',
      kind: 'battery',
      voltageVolts: 5,
      rotationDeg: 0,
      pins: { positive: 'top.plus.2', negative: 'top.minus.2' },
    },
    { id: 'S1', kind: 'switch', closed: true, rotationDeg: 0, pins: { a: 'C12', b: 'C14' } },
    { id: 'R1', kind: 'resistor', resistanceOhms: 330, rotationDeg: 0, pins: { a: 'H22', b: 'H26' } },
    {
      id: 'D1',
      kind: 'led',
      forwardVoltageVolts: 2,
      rotationDeg: 0,
      pins: { anode: 'D31', cathode: 'D32' },
    },
    { id: 'R2', kind: 'resistor', resistanceOhms: 220, rotationDeg: 0, pins: { a: 'B41', b: 'B45' } },
    {
      id: 'D2',
      kind: 'led',
      forwardVoltageVolts: 2,
      rotationDeg: 0,
      pins: { anode: 'H50', cathode: 'H51' },
    },
  ],
  wires: [
    jumper(1, 'top.plus.7', 'A12', '#f34335'),
    jumper(2, 'E14', 'G22', '#2baa76'),
    jumper(3, 'F26', 'C31', '#ffae1f'),
    jumper(4, 'B32', 'top.minus.22', '#277bed'),
    jumper(5, 'A14', 'A41', '#ed3838'),
    jumper(6, 'D45', 'F50', '#ffb31f'),
    jumper(7, 'J51', 'bottom.minus.40', '#2679f0'),
    jumper(8, 'bottom.minus.24', 'bottom.minus.27', '#303946'),
    jumper(9, 'top.minus.5', 'bottom.minus.4', '#303946'),
  ],
}
