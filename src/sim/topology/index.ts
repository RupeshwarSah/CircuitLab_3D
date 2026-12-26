import type { PinRef } from '../../model/circuit'
import type { Branch, BuildNetlist, NetId, Netlist } from '../contracts'

const liftedPin = '@pin'

/** Union-find with the smallest real contact ID as representative, independent of edit order. */
class Connections {
  private readonly parent = new Map<string, string>()

  find(id: string): string {
    const parent = this.parent.get(id)
    if (parent === undefined) return id
    const root = this.find(parent)
    this.parent.set(id, root)
    return root
  }

  join(a: string, b: string): void {
    const left = this.find(a)
    const right = this.find(b)
    if (left === right) return
    // Closing an instrumented switch joins the lifted pin to its opposite contact.
    // Keep that contact's existing name in netByHole.
    if (left === liftedPin || (right !== liftedPin && left > right)) this.parent.set(left, right)
    else this.parent.set(right, left)
  }
}

/** A branch connects its endpoint nets into one island without shorting them. */
function partition(branches: Branch[]): Netlist['circuits'] {
  const islands = new Connections()
  for (const { from, to } of branches) islands.join(from, to)

  const groups = new Map<NetId, Branch[]>()
  branches.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  for (const branch of branches) {
    const id = islands.find(branch.from)
    const group = groups.get(id)
    if (group) group.push(branch)
    else groups.set(id, [branch])
  }

  return Array.from(groups, ([id, group]) => ({
    referenceNetId: group.find(branch => branch.kind === 'battery')?.to ?? id,
    nets: [...new Set(group.flatMap(branch => [branch.from, branch.to]))].sort(),
    branches: group,
  }))
}

function meterSource(from: NetId, to: NetId): Branch {
  return { kind: 'meterSource', id: '@meter', from, to, voltageVolts: 0 }
}

/** Rebuild from a validated document each time so removing an ideal link can split a net. */
export const buildNetlist: BuildNetlist = (document, board, series) => {
  const contacts = new Connections()
  const firstInGroup = new Map<string, string>()
  for (const { id, groupId } of board.holes) {
    const first = firstInGroup.get(groupId)
    if (first === undefined) firstInGroup.set(groupId, id)
    else contacts.join(first, id)
  }
  for (const wire of document.wires) contacts.join(wire.start, wire.end)

  const branches: Branch[] = []
  const insertion = series?.connection === 'insertion' ? series.pin : undefined
  for (const component of document.components) {
    const { kind, id, pins } = component
    // Lift the target pin without moving the socket or any other contacts on its strip.
    const pin = (role: PinRef['pin'], hole: string): string => {
      if (insertion?.componentId !== id || insertion.pin !== role) return hole
      branches.push(meterSource(hole, liftedPin))
      return liftedPin
    }

    switch (kind) {
      case 'battery':
        branches.push({
          kind, id, from: pin('positive', pins.positive), to: pin('negative', pins.negative),
          voltageVolts: component.voltageVolts,
        })
        break
      case 'resistor':
        branches.push({
          kind, id, from: pin('a', pins.a), to: pin('b', pins.b),
          resistanceOhms: component.resistanceOhms,
        })
        break
      case 'led':
        branches.push({
          kind, id, from: pin('anode', pins.anode), to: pin('cathode', pins.cathode),
          forwardVoltageVolts: component.forwardVoltageVolts,
        })
        break
      case 'switch': {
        // A meter at an open switch still measures a real zero-current branch.
        const a = pin('a', pins.a)
        const b = pin('b', pins.b)
        if (component.closed) contacts.join(a, b)
        break
      }
    }
  }

  // Empty strips still support continuity checks, but need no matrix or voltage reference.
  const netByHole = Object.fromEntries(board.holes.map(({ id }) => [id, contacts.find(id)]))
  if (series?.connection === 'probes' &&
      Object.hasOwn(netByHole, series.red) && Object.hasOwn(netByHole, series.black)) {
    branches.push(meterSource(series.red, series.black))
  }
  const circuits = partition(branches.map(branch => ({
    ...branch, from: contacts.find(branch.from), to: contacts.find(branch.to),
  })))
  return { netByHole, circuits }
}
