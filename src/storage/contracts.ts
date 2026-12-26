import type { ExperimentProgress } from '../lessons/contracts'
import type { CircuitDocument } from '../model/circuit'

/** A portable snapshot, independent of the local database and derived readings. */
export interface SaveFile {
  readonly schemaVersion: 1
  readonly id: string
  readonly name: string
  readonly updatedAtIso: string
  readonly document: CircuitDocument
  readonly experiment: ExperimentProgress | null
}
