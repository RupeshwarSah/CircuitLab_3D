import { board } from '../../board'
import type { CircuitDocument, Component } from '../../model/circuit'
import type { ExperimentDefinition } from '../contracts'
import { continuity, divider, led, network, switched } from './checks'

function starter(...components: Component[]): CircuitDocument {
  return { schemaVersion: 1, boardLayoutId: board.id, components, wires: [] }
}

function battery(negative: string): Component {
  return {
    id: 'V1', kind: 'battery', voltageVolts: 5, rotationDeg: 0,
    pins: { positive: 'A28', negative },
  }
}

function resistor(resistanceOhms = 1000): Component {
  return {
    id: 'R1', kind: 'resistor', resistanceOhms, rotationDeg: 0,
    pins: { a: 'B28', b: 'B32' },
  }
}

function secondResistor(): Component {
  return {
    id: 'R2', kind: 'resistor', resistanceOhms: 1000, rotationDeg: 0,
    pins: { a: 'D32', b: 'D36' },
  }
}

export const experiments: readonly ExperimentDefinition[] = [
  {
    id: 'continuity',
    title: 'Breadboard basics',
    version: 1,
    starter: starter(),
    steps: [
      {
        id: 'strip',
        objective: 'Set the meter to Ω. Probe A28 and E28 to find a connected strip.',
        hints: [
          'Follow column 28 on the top half of the board.',
          'Put red on A28 and black on E28. A metal strip links all five holes.',
        ],
        check: continuity('strip'),
      },
      {
        id: 'trench',
        objective: 'Leave red on A28. Move black across the center gap to J28 and look for OL.',
        hints: [
          'Use the same column number on both sides of the gap.',
          'Remove any jumper between the two sides. OL means the path is open.',
        ],
        check: continuity('trench'),
      },
      {
        id: 'bridge',
        objective: 'Connect E28 to F28 with a wire. Probe A28 and J28 again for 0 Ω.',
        hints: [
          'The wire can use any free socket on each of the two strips.',
          'Choose Wire, click E28, then F28. Return to Ω with the probes on A28 and J28.',
        ],
        check: continuity('bridge'),
      },
    ],
  },
  {
    id: 'resistance',
    title: 'Resistor networks',
    version: 1,
    starter: starter(resistor(), secondResistor()),
    steps: [
      {
        id: 'series',
        objective: 'Measure both 1 kΩ resistors in series. Probe A28 and A36 in Ω mode.',
        hints: [
          'The two resistors meet at column 32. Measure between the two outer ends.',
          'Keep the battery disconnected. The two resistances add to 2 kΩ.',
        ],
        check: network('series'),
      },
      {
        id: 'parallel',
        objective: 'Move the second resistor from D32–D36 to D28–D32. Measure A28 to A32.',
        hints: [
          'In parallel, both resistors share both ends. Keep the first resistor in place.',
          'Select the lower resistor, choose Move and anchor it at D28. Two equal paths halve the reading to 500 Ω.',
        ],
        check: network('parallel'),
      },
    ],
  },
  {
    id: 'divider',
    title: 'Voltage divider',
    version: 1,
    starter: starter(battery('A36'), resistor(), secondResistor()),
    steps: [
      {
        id: 'supply',
        objective: 'Check the 5 V supply. In DC V, put red on E28 and black on E36.',
        hints: [
          'Use the two strips connected to the battery leads.',
          'The meter subtracts black from red. Swap the probes if the display shows −5 V.',
        ],
        check: divider('supply'),
      },
      {
        id: 'midpoint',
        objective: 'Keep black on E36. Move red to E32 to measure the midpoint voltage.',
        hints: [
          'The two resistors share the strip at column 32.',
          'Each equal resistor drops half the supply. Expect +2.5 V relative to the negative lead.',
        ],
        check: divider('midpoint'),
      },
    ],
  },
  {
    id: 'switch',
    title: 'Switched current',
    version: 1,
    starter: starter(battery('A34'), resistor(2000), {
      id: 'S1', kind: 'switch', closed: true, rotationDeg: 0, pins: { a: 'D32', b: 'D34' },
    }),
    steps: [
      {
        id: 'closed',
        objective: 'With the switch closed, measure current through the 2 kΩ resistor at B28.',
        hints: [
          'A current meter belongs in the loop. Select the resistor, then choose DC A.',
          'Use Insert in series at pin a (B28). Dividing 5 V by 2 kΩ gives 2.5 mA.',
        ],
        check: switched(true),
      },
      {
        id: 'open',
        objective: 'Open the switch at D32–D34. Check the current again in the same loop.',
        hints: [
          'Toggle the switch and leave the battery connected.',
          'Keep the meter in series at B28. An open switch breaks the only path, so expect 0 A.',
        ],
        check: switched(false),
      },
    ],
  },
  {
    id: 'led',
    title: 'LED troubleshooting',
    version: 1,
    starter: starter(battery('A33'), resistor(290), {
      id: 'D1', kind: 'led', rotationDeg: 180, forwardVoltageVolts: 2,
      pins: { anode: 'D33', cathode: 'D32' },
    }),
    steps: [
      {
        id: 'polarity',
        objective: 'The LED is backwards. Turn it around so the anode is at D32 and the cathode at D33.',
        hints: [
          'The anode faces the resistor. The flat side marks the cathode, which faces battery negative.',
          'Delete the LED and place a new one starting at D32, pointing right. Keep the 290 Ω resistor in series.',
        ],
        check: led(false),
      },
      {
        id: 'current',
        objective: 'Measure the glowing LED’s current through the resistor at B28. Aim for 10 mA.',
        hints: [
          'The resistor and LED share one current path.',
          'Select the 290 Ω resistor. Choose DC A and Insert in series at pin a (B28).',
        ],
        check: led(true),
      },
    ],
  },
]
