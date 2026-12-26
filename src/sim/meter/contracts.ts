import type { HoleId } from '../../model/board'
import type { PinRef } from '../../model/circuit'
import type { Netlist, SimulationResult, SolveId } from '../contracts'

/** Temporary meter connections live outside the saved circuit. */
export type MeterState =
  | {
      readonly mode: 'voltage' | 'resistance' | 'current'
      readonly connection: 'probes'
      readonly red: HoleId | null
      readonly black: HoleId | null
    }
  | {
      readonly mode: 'current'
      readonly connection: 'insertion'
      /** Positive current flows from the board into this pin. */
      readonly pin: PinRef
    }

/** Match both the solve ID and the meter snapshot before displaying a result. */
export type Measurement = {
  readonly solveId: SolveId
  readonly meter: MeterState
} & (
  | { readonly status: 'incomplete' }
  | { readonly status: 'invalid'; readonly reason: string }
  /** No conductive path in resistance mode. */
  | { readonly status: 'open' }
  /** SI units by mode. Voltage is red minus black, current enters red. */
  | { readonly status: 'reading'; readonly value: number }
)

/** Current mode reads a netlist solved with the temporary series branch. */
export type Measure = (
  netlist: Netlist,
  simulation: SimulationResult,
  meter: MeterState,
) => Measurement
