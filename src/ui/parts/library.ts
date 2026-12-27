import type { Component } from '../../model/circuit'

export type PartKind = Component['kind'] | 'wire'

export const WIRE_COLORS = {
  Red: '#f15d57',
  Yellow: '#fcbb47',
  Green: '#49ce85',
  Blue: '#5196f8',
  Purple: '#b48cff',
  Black: '#252930',
} as const

export const library = {
  resistor: {
    name: 'Resistor',
    detail: '1 kΩ',
    keywords: 'resistance ohm axial',
    tip: 'Place the resistor across two different strips to limit current.',
  },
  led: {
    name: 'LED',
    detail: 'Red · 2 V',
    keywords: 'light emitting diode anode cathode',
    tip: 'Connect the anode to the positive side through a resistor.',
  },
  battery: {
    name: 'Battery',
    detail: '5 V DC',
    keywords: 'supply power voltage source',
    tip: 'Connect the positive and negative leads to separate strips.',
  },
  switch: {
    name: 'Switch',
    detail: 'SPST · Closed',
    keywords: 'toggle',
    tip: 'Place the switch in series to open or close a circuit.',
  },
  wire: {
    name: 'Wire',
    detail: 'Jumper',
    keywords: 'cable connector',
    tip: 'Choose two sockets to connect. Crossing wires stay separate.',
  },
} satisfies Record<Exclude<PartKind, 'device'>, { name: string; detail: string; keywords: string; tip: string }>
