import { validateDocument } from '../model'
import type { CircuitDocument, Component, Wire } from '../model/circuit'
import type { ApplyEdit, EditorCommand } from './contracts'

function put<T extends { readonly id: string }>(items: readonly T[], item: T): readonly T[] {
  // A tool may reuse its preview's pins or bends after committing the gesture.
  const snapshot = structuredClone(item)
  const index = items.findIndex(({ id }) => id === item.id)
  if (index < 0) return [...items, snapshot]
  const updated = items.slice()
  updated[index] = snapshot
  return updated
}

function propose(document: CircuitDocument, command: EditorCommand): CircuitDocument | null {
  switch (command.kind) {
    case 'putComponent':
      return { ...document, components: put(document.components, command.component) }
    case 'putWire':
      return { ...document, wires: put(document.wires, command.wire) }
    case 'removeComponent': {
      const components = document.components.filter(({ id }) => id !== command.id)
      return components.length === document.components.length ? null : { ...document, components }
    }
    case 'removeWire': {
      const wires = document.wires.filter(({ id }) => id !== command.id)
      return wires.length === document.wires.length ? null : { ...document, wires }
    }
  }
}

function sameElectricalPart(a: Component, b: Component): boolean {
  switch (a.kind) {
    case 'device':
      return b.kind === 'device' && JSON.stringify(a) === JSON.stringify(b)
    case 'battery':
      return (
        b.kind === 'battery' &&
        a.voltageVolts === b.voltageVolts &&
        a.pins.positive === b.pins.positive &&
        a.pins.negative === b.pins.negative
      )
    case 'led':
      return (
        b.kind === 'led' &&
        a.forwardVoltageVolts === b.forwardVoltageVolts &&
        a.pins.anode === b.pins.anode &&
        a.pins.cathode === b.pins.cathode
      )
    case 'switch':
      return b.kind === 'switch' && a.closed === b.closed && a.pins.a === b.pins.a && a.pins.b === b.pins.b
    case 'resistor':
      return (
        b.kind === 'resistor' &&
        a.resistanceOhms === b.resistanceOhms &&
        a.pins.a === b.pins.a &&
        a.pins.b === b.pins.b
      )
  }
}

function sameRouting(a: Wire, b: Wire): boolean {
  return (
    a.color === b.color &&
    a.bends.length === b.bends.length &&
    a.bends.every((point, i) => {
      const other = b.bends[i]
      return point.xMm === other?.xMm && point.yMm === other.yMm && point.heightMm === other.heightMm
    })
  )
}

function classify(
  document: CircuitDocument,
  command: EditorCommand,
): 'electrical' | 'visual' | 'unchanged' {
  if (command.kind === 'putWire') {
    const wire = command.wire
    const old = document.wires.find(({ id }) => id === wire.id)
    if (!old || old.start !== wire.start || old.end !== wire.end) return 'electrical'
    return sameRouting(old, wire) ? 'unchanged' : 'visual'
  }
  if (command.kind === 'putComponent') {
    const component = command.component
    const old = document.components.find(({ id }) => id === component.id)
    if (!old || !sameElectricalPart(old, component)) return 'electrical'
    return old.rotationDeg === component.rotationDeg ? 'unchanged' : 'visual'
  }
  return 'electrical'
}

export const applyEdit: ApplyEdit = (document, board, command) => {
  const candidate = propose(document, command)
  if (!candidate) return { status: 'rejected', reason: 'The selected item no longer exists.' }
  const reason = validateDocument(candidate, board)
  if (reason !== null) return { status: 'rejected', reason }

  const change = classify(document, command)
  return {
    status: 'accepted',
    document: change === 'unchanged' ? document : candidate,
    electrical: change === 'electrical',
  }
}
