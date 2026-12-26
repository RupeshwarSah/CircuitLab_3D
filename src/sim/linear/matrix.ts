/** Solve a disposable augmented matrix by scaled partial pivoting. */
export function eliminate(rows: Float64Array[]): Float64Array | 'singular' | 'unreliable' {
  const size = rows.length
  for (const row of rows) {
    let scale = 0
    for (let j = 0; j < size; j++) scale = Math.max(scale, Math.abs(row[j]!))
    if (!Number.isFinite(scale)) return 'unreliable'
    if (scale === 0) return 'singular'
    for (let j = 0; j <= size; j++) row[j] = row[j]! / scale
  }

  for (let k = 0; k < size; k++) {
    let best = k
    for (let i = k + 1; i < size; i++) {
      if (Math.abs(rows[i]![k]!) > Math.abs(rows[best]![k]!)) best = i
    }
    const pivot = rows[best]!
    if (pivot[k] === 0) return 'singular'
    if (Math.abs(pivot[k]!) <= size * Number.EPSILON) return 'unreliable'
    rows[best] = rows[k]!
    rows[k] = pivot

    for (let i = k + 1; i < size; i++) {
      const row = rows[i]!
      if (row[k] === 0) continue
      const factor = row[k]! / pivot[k]!
      for (let j = k + 1; j <= size; j++) row[j] = row[j]! - factor * pivot[j]!
    }
  }

  const solution = new Float64Array(size)
  for (let i = size - 1; i >= 0; i--) {
    const row = rows[i]!
    let rhs = row[size]!
    for (let j = i + 1; j < size; j++) rhs -= row[j]! * solution[j]!
    solution[i] = rhs / row[i]!
    if (!Number.isFinite(solution[i])) return 'unreliable'
  }
  return solution
}
