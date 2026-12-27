import type { BoardLayout, HoleId } from '../model/board'
import type { CircuitDocument, Component, ComponentId, PinRef } from '../model/circuit'

/** Fresh for each electrical revision, including changes to a temporary series connection. */
export type SolveId = number
export type NetId = string

/** Orient a to b, positive to negative, anode to cathode, or red to black. */
export type Branch = {
  readonly id: ComponentId
  readonly from: NetId
  readonly to: NetId
} & (
  | Pick<Extract<Component, { kind: 'device' }>, 'kind' | 'model' | 'params' | 'pins'>
  | { readonly kind: 'resistor'; readonly resistanceOhms: number }
  | { readonly kind: 'battery'; readonly voltageVolts: number }
  | { readonly kind: 'led'; readonly forwardVoltageVolts: number }
  /** The @meter ID is reserved and must never identify a saved component. */
  | { readonly kind: 'meterSource'; readonly id: '@meter'; readonly voltageVolts: 0 }
)

/** Contacts, wires and closed switches are already merged into nets. */
export interface Netlist {
  readonly netByHole: Readonly<Record<HoleId, NetId>>
  readonly circuits: readonly {
    readonly referenceNetId: NetId
    readonly nets: readonly NetId[]
    readonly branches: readonly Branch[]
  }[]
}

export interface SimulationDiagnostic {
  readonly severity: 'warning' | 'error'
  readonly code: string
  readonly componentIds: readonly ComponentId[]
}

/** Positive current follows branch orientation. Positive power is absorbed. */
export interface BranchReadings {
  /**
   * Positive entering A, collector, drain or driver output for V2 devices.
   * Null marks an indeterminate value, as with redundant ideal sources.
   */
  readonly currentAmps: number | null
  readonly powerWatts: number | null
}

export interface CircuitReadings {
  readonly voltageVolts: Readonly<Record<NetId, number>>
  readonly branches: Readonly<Record<ComponentId, BranchReadings>>
}

export type CircuitResult = {
  readonly referenceNetId: NetId
  readonly diagnostics: readonly SimulationDiagnostic[]
} & (
  | { readonly status: 'solved'; readonly readings: CircuitReadings }
  | { readonly status: 'failed'; readonly readings?: never }
)

export interface SimulationResult {
  readonly solveId: SolveId
  readonly circuits: readonly CircuitResult[]
}

/** Only complete connections enter the netlist. An inserted source runs from board to pin. */
export type SeriesConnection =
  | { readonly connection: 'insertion'; readonly pin: PinRef }
  | { readonly connection: 'probes'; readonly red: HoleId; readonly black: HoleId }

export type BuildNetlist = (
  document: CircuitDocument,
  board: BoardLayout,
  seriesConnection?: SeriesConnection,
) => Netlist

export type SolveCircuit = (netlist: Netlist, solveId: SolveId) => SimulationResult
