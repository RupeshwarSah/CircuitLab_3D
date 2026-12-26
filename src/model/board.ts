export type HoleId = string
export type BoardLayoutId = string

/**
 * Top view, with the origin at the upper-left board edge. X increases to the
 * right (1–63), Y down (A–J). IDs are A1…J63 or e.g. top.plus.1…top.plus.50.
 */
export interface BoardLayout {
  readonly id: BoardLayoutId
  readonly widthMm: number
  readonly heightMm: number
  readonly pitchMm: number
  readonly holes: readonly {
    readonly id: HoleId
    readonly xMm: number
    readonly yMm: number
    /** Holes in the same conductive strip or rail segment share this ID. */
    readonly groupId: string
  }[]
}
