import type { CircuitDocument } from '../model/circuit'
import type { Netlist, SimulationResult } from '../sim/contracts'
import type { Measurement } from '../sim/meter/contracts'

export interface ExperimentContext {
  readonly document: CircuitDocument
  readonly netlist: Netlist
  readonly simulation: SimulationResult
  readonly measurement: Measurement | null
}

/** Lesson code stays in the application. Only progress and the circuit are persisted. */
export interface ExperimentDefinition {
  readonly id: string
  readonly version: number
  readonly title: string
  readonly starter: CircuitDocument
  readonly steps: readonly {
    readonly id: string
    readonly objective: string
    readonly hints: readonly string[]
    readonly check: (context: ExperimentContext) => {
      readonly complete: boolean
      readonly feedback: string
    }
  }[]
}

export interface ExperimentProgress {
  readonly experimentId: string
  readonly version: number
  readonly completedStepIds: readonly string[]
  readonly activeStepId: string | null
}
