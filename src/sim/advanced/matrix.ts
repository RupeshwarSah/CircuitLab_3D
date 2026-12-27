import { eliminate } from '../linear/matrix'

/**
 * Real MNA for DC and transients. Phasors use the same elimination kernel via
 * the real block matrix [G -B; B G] for the complex system (G + jB)x = b.
 */
export class Matrix {
  private readonly rows: Float64Array[]
  private readonly size: number

  constructor(
    private readonly count: number,
    private readonly ac: boolean,
  ) {
    this.size = ac ? 2 * count : count
    this.rows = Array.from({ length: this.size }, () => new Float64Array(this.size + 1))
  }

  private add(i: number, j: number, value: number) {
    const row = this.rows[i]!
    row[j] = row[j]! + value
  }

  // The reference node has index -1. Its KCL follows from all other rows.
  coefficient(i: number, j: number, g: number, b = 0) {
    if (i < 0 || j < 0) return
    this.add(i, j, g)
    if (this.ac) {
      this.add(i + this.count, j + this.count, g)
      this.add(i, j + this.count, -b)
      this.add(i + this.count, j, b)
    }
  }

  rhs(i: number, value: number) {
    if (i >= 0) this.add(i, this.size, value)
  }

  solve(checkResidual: boolean) {
    // Keep unscaled KCL and source rows for a DC backward-error check.
    const x = eliminate(checkResidual ? this.rows.map((row) => row.slice()) : this.rows)
    if (typeof x === 'string') throw new Error(x === 'singular' ? 'floating-node' : x)
    if (checkResidual) {
      for (const row of this.rows) {
        let residual = -row[this.size]!
        let scale = Math.abs(residual)
        for (let i = 0; i < this.size; i++) {
          const term = row[i]! * x[i]!
          residual += term
          scale += Math.abs(term)
        }
        if (!Number.isFinite(scale) || Math.abs(residual) > 1e-12 + 1e-9 * scale)
          throw new Error('unreliable')
      }
    }
    return x
  }
}
