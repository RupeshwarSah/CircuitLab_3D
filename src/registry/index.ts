import type { Definition, Model, Parameter } from './contracts'
export * from './contracts'
function value(label: string, unit: string, initial: number, min: number, max: number): Parameter {
  return { label, unit, default: initial, min, max }
}
function choice(label: string, choices: readonly string[], initial = 0): Parameter {
  return { ...value(label, '', initial, 0, choices.length - 1), choices }
}
function row(...pins: [key: string, label: string, x?: number][]): Definition['pins'] {
  return pins.map(([key, label, x], i) => ({ key, label, x: x ?? i, y: 0 }))
}
const linear = ['dc', 'transient', 'ac'] as const
const nonlinear = ['dc', 'transient'] as const
const diodePins = row(['a', 'Anode'], ['b', 'Cathode · band', 3])
const diodeParams = { forwardVoltage: value('Forward voltage', 'V', 0.7, 0.01, 5) }
const sourcePins = row(['a', 'Output +'], ['b', 'Return −', 2])
const sourceParams = {
  amplitude: value('Amplitude', 'V peak', 1, 0, 1000),
  frequency: value('Frequency', 'Hz', 1000, 0.01, 1e6),
  offset: value('Offset', 'V', 0, -1000, 1000),
}
const transistor = {
  category: 'Transistors',
  modes: nonlinear,
  pins: row(['c', 'Collector'], ['b', 'Base'], ['e', 'Emitter']),
  parameters: {
    beta: value('Current gain', '', 100, 1, 1000),
    vbe: value('Base-emitter drop', 'V', 0.7, 0.1, 2),
  },
}
const amplifier = {
  category: 'Analog ICs',
  modes: nonlinear,
  pins: row(['plus', 'Non-inverting +'], ['minus', 'Inverting −'], ['out', 'Output']),
  parameters: {
    gain: value('Open-loop gain', '', 100000, 1, 1e6),
    rail: value('Rail magnitude', 'V', 12, 0.1, 100),
  },
}
const gate = {
  category: 'Logic',
  modes: nonlinear,
  pins: row(['a', 'Input A'], ['b', 'Input B'], ['out', 'Output']),
  parameters: { high: value('Logic high', 'V', 5, 1, 15) },
}

// Aliases are search aids, never a vendor model or pinout guarantee.
const definitions: Record<Model, Omit<Definition, 'asset' | 'placement'>> = {
  resistor: {
    name: 'Resistor',
    category: 'Passives',
    prefix: 'R',
    aliases: ['axial', 'CFR25', 'variable resistor', 'ohm'],
    description: 'Limits current. Edit its resistance to use it as a two-terminal rheostat.',
    pins: row(['a', 'A'], ['b', 'B', 4]),
    parameters: { resistanceOhms: value('Resistance', 'Ω', 1000, 0.001, 1e12) },
    modes: linear,
  },
  capacitor: {
    name: 'Capacitor',
    category: 'Passives',
    prefix: 'C',
    aliases: ['ceramic', 'electrolytic', 'MLCC', '104', 'C315'],
    description:
      'Stores charge. Set an initial A-to-B voltage for discharge experiments. Ideal model without polarity limits.',
    pins: row(['a', 'A +'], ['b', 'B −']),
    parameters: {
      capacitance: value('Capacitance', 'F', 1e-6, 1e-12, 10),
      initialVoltage: value('Initial voltage', 'V', 0, -1000, 1000),
    },
    modes: linear,
  },
  inductor: {
    name: 'Inductor',
    category: 'Passives',
    prefix: 'L',
    aliases: ['coil', 'choke', '78F'],
    description:
      'Stores magnetic energy. Initial current flows from A to B. Try an RL step or RLC resonator.',
    pins: row(['a', 'A'], ['b', 'B', 2]),
    parameters: {
      inductance: value('Inductance', 'H', 0.01, 1e-9, 1000),
      initialCurrent: value('Initial current', 'A', 0, -100, 100),
    },
    modes: linear,
  },
  potentiometer: {
    name: 'Potentiometer',
    category: 'Passives',
    prefix: 'RV',
    aliases: ['trimpot', '3296W', 'variable resistor', 'rheostat'],
    description:
      'Adjustable divider. Position is the fraction of total resistance between A and the wiper.',
    pins: row(['a', 'End A'], ['w', 'Wiper'], ['b', 'End B']),
    parameters: {
      resistance: value('Total resistance', 'Ω', 10000, 1, 1e9),
      position: value('Position from A', 'fraction', 0.5, 0, 1),
    },
    modes: linear,
  },
  battery: {
    name: 'DC power supply',
    category: 'Sources',
    prefix: 'V',
    aliases: ['battery', 'adjustable DC voltage source'],
    description: 'Ideal DC source. Choose the positive socket first, then the negative socket.',
    pins: row(['positive', 'Positive +'], ['negative', 'Negative −']),
    parameters: { voltageVolts: value('Voltage', 'V', 5, -1000, 1000) },
    modes: linear,
  },
  generator: {
    name: 'Function generator',
    category: 'Sources',
    prefix: 'FG',
    aliases: ['signal generator', 'sine', 'square', 'triangle', 'pulse'],
    description:
      'Drive a circuit with a periodic signal. Connect the scope across output and return. DC reads the offset.',
    pins: sourcePins,
    parameters: {
      waveform: choice('Waveform', ['Sine', 'Square', 'Triangle', 'Pulse']),
      ...sourceParams,
      duty: value('Duty cycle', 'fraction', 0.5, 0.01, 0.99),
    },
    modes: linear,
  },
  ac: {
    name: 'AC voltage source',
    category: 'Sources',
    prefix: 'AC',
    aliases: ['sine', 'sinusoidal'],
    description: 'Sine source with DC offset. Try it at the input of an AC filter.',
    pins: sourcePins,
    parameters: sourceParams,
    modes: linear,
  },
  switch: {
    name: 'Switch',
    category: 'Switches',
    prefix: 'S',
    aliases: ['SPST', 'toggle'],
    description: 'Open or close an ideal series contact.',
    pins: row(['a', 'A'], ['b', 'B', 2]),
    parameters: { closed: choice('State', ['Open', 'Closed'], 1) },
    modes: linear,
  },
  led: {
    name: 'LED',
    category: 'Diodes',
    prefix: 'LED',
    aliases: ['light emitting diode', 'indicator', 'red'],
    description: 'Indicates forward current. Use a series resistor to limit current to 20 mA or less.',
    pins: row(['anode', 'Anode +'], ['cathode', 'Cathode −']),
    parameters: { forwardVoltageVolts: value('Forward voltage', 'V', 2, 0.1, 10) },
    modes: nonlinear,
  },
  diode: {
    name: 'Rectifier diode',
    category: 'Diodes',
    prefix: 'D',
    aliases: ['1N4001', '1N4007', '1N4148', 'silicon'],
    description: 'Conducts from anode to cathode above the forward knee. Try a half-wave rectifier.',
    pins: diodePins,
    parameters: diodeParams,
    modes: nonlinear,
  },
  zener: {
    name: 'Zener diode',
    category: 'Diodes',
    prefix: 'ZD',
    aliases: ['BZX55C5V1', '1N4733A', 'regulator'],
    description:
      'Clamps reverse voltage at breakdown. Connect the cathode to the positive side through a resistor.',
    pins: diodePins,
    parameters: { ...diodeParams, breakdown: value('Breakdown voltage', 'V', 5.1, 0.5, 200) },
    modes: nonlinear,
  },
  npn: {
    ...transistor,
    name: 'NPN transistor',
    prefix: 'Q',
    aliases: ['BJT', '2N3904', 'BC547'],
    description:
      'Current-controlled bipolar model. Use a base resistor and connect the emitter to the low side.',
  },
  pnp: {
    ...transistor,
    name: 'PNP transistor',
    prefix: 'QP',
    aliases: ['BJT', '2N3906', 'BC557'],
    description:
      'Complementary bipolar model. Pull the base below the emitter through a resistor to conduct.',
  },
  nmos: {
    category: 'Transistors',
    name: 'N-channel MOSFET',
    prefix: 'M',
    aliases: ['NMOS', '2N7000', 'BS170'],
    description: 'Enhancement-mode transistor. Raise gate voltage above the source to turn on.',
    pins: row(['d', 'Drain'], ['g', 'Gate'], ['s', 'Source']),
    parameters: {
      threshold: value('Gate threshold', 'V', 2, 0.01, 20),
      gain: value('Gain factor', 'A/V²', 0.1, 1e-6, 100),
    },
    modes: nonlinear,
  },
  opamp: {
    ...amplifier,
    name: 'Operational amplifier',
    prefix: 'U',
    aliases: ['op amp', 'op-amp', 'LM358', 'LM741'],
    description:
      'Differential gain stage with implicit symmetric rails. Use negative feedback for linear operation.',
  },
  comparator: {
    ...amplifier,
    name: 'Comparator',
    prefix: 'CMP',
    aliases: ['LM393', 'voltage comparator'],
    description:
      'Compares voltages with implicit symmetric rails and a driven output. No external pull-up needed.',
  },
  and: {
    ...gate,
    name: 'AND gate',
    prefix: 'AND',
    aliases: ['74HC08', 'SN74HC08', '7408'],
    description: 'Output is high when both inputs are high. Single gate with implicit power.',
  },
  or: {
    ...gate,
    name: 'OR gate',
    prefix: 'OR',
    aliases: ['74HC32', 'SN74HC32', '7432'],
    description: 'Output is high when either input is high. Single gate with implicit power.',
  },
  xor: {
    ...gate,
    name: 'XOR gate',
    prefix: 'XOR',
    aliases: ['74HC86', 'SN74HC86', '7486', 'exclusive or'],
    description: 'Output is high when the inputs differ. Use for the sum bit of a half adder.',
  },
  not: {
    ...gate,
    name: 'NOT gate',
    prefix: 'INV',
    aliases: ['74HC04', 'SN74HC04', '7404', 'inverter'],
    pins: row(['a', 'Input'], ['out', 'Output']),
    description: 'Inverts a logic level. Single gate with implicit power.',
  },
  timer: {
    category: 'Analog ICs',
    name: '555 timer',
    prefix: 'T',
    aliases: ['NE555', 'LM555', 'astable oscillator'],
    pins: row(['a', 'Trigger and threshold'], ['b', 'Discharge'], ['out', 'Output']),
    description:
      'Astable module. Connect R1 from supply to b, R2 from b to a and C from a to ground. Match the supply voltage and view the output on the scope.',
    parameters: { high: value('Supply voltage', 'V', 5, 5, 15) },
    modes: nonlinear,
  },
  dflip: {
    ...gate,
    name: 'D flip-flop',
    prefix: 'FF',
    aliases: ['74HC74', 'SN74HC74', 'DFF', 'memory'],
    pins: row(['a', 'Data D'], ['b', 'Clock'], ['out', 'Output Q']),
    description: 'Captures D on each rising clock edge and holds it at Q. Starts low on each acquisition.',
  },
  counter: {
    ...gate,
    name: 'Counter',
    prefix: 'CNT',
    aliases: ['frequency divider', 'divide by 2N', 'binary counter'],
    pins: row(['a', 'Clock'], ['b', 'Reset · active high'], ['out', 'Output Q']),
    description:
      'Q starts low and toggles every N rising clock edges. Set N to a whole number. Hold reset low to count.',
    parameters: {
      ...gate.parameters,
      halfPeriod: { ...value('Edges per toggle', '', 1, 1, 128), integer: true },
    },
  },
}

// Resolve V1 by key in the versioned assets manifest, V2 by module URL.
function placement(model: Model): Pick<Definition, 'asset' | 'placement'> {
  switch (model) {
    case 'battery':
      return { asset: model, placement: 'leads' }
    case 'resistor':
    case 'switch':
    case 'led':
      return { asset: model, placement: 'fixed' }
    case 'generator':
    case 'ac':
      return { asset: '/v2/instruments/' + model + '.glb', placement: 'fixed' }
    default:
      return { asset: '/v2/components/' + model + '.glb', placement: 'fixed' }
  }
}
export const registry = Object.fromEntries(
  (Object.keys(definitions) as Model[]).map((model) => [
    model,
    { ...definitions[model], ...placement(model) },
  ]),
) as Record<Model, Definition>

export function defaults(model: Model): Record<string, number> {
  return Object.fromEntries(Object.entries(registry[model].parameters).map(([key, p]) => [key, p.default]))
}
export function validParams(model: Model, params: Readonly<Record<string, number>>): boolean {
  const { parameters } = registry[model]
  return (
    Object.keys(params).length === Object.keys(parameters).length &&
    Object.entries(parameters).every(([key, p]) => {
      const n = params[key]
      return (
        Object.hasOwn(params, key) &&
        n !== undefined &&
        Number.isFinite(n) &&
        n >= p.min &&
        n <= p.max &&
        (!(p.choices || p.integer) || Number.isInteger(n))
      )
    })
  )
}
