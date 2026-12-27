import type { Branch } from '../contracts'

type Read = (net: string) => number

/**
 * Per-acquisition latch state. Read inputs only from a converged solution
 * so Newton iterations, branch order and probe count cannot create edges.
 */
export function sequential(branches: readonly Branch[]) {
  const outputs = new Map<string, boolean>()
  const timers: Array<(read: Read) => boolean> = []
  const registers: Array<(read: Read) => boolean> = []
  for (const branch of branches) {
    if (branch.kind !== 'device') continue
    const { id, model, params, from: a, to: b } = branch
    const high = params.high!
    if (model === 'timer') {
      outputs.set(id, true)
      timers.push((read) => {
        const prior = outputs.get(id)!
        const timing = read(a)
        const next = timing <= high / 3 ? true : timing >= (2 * high) / 3 ? false : prior
        outputs.set(id, next)
        return prior !== next
      })
    }
    if (model !== 'dflip' && model !== 'counter') continue
    let previousClock: boolean | undefined
    let count = 0
    outputs.set(id, false)
    registers.push((read) => {
      const prior = outputs.get(id)!
      const left = read(a) > high / 2
      const right = read(b) > high / 2
      const clock = model === 'dflip' ? right : left
      const rising = previousClock === false && clock
      previousClock = clock
      if (model === 'counter' && right) {
        count = 0
        outputs.set(id, false)
      } else if (rising) {
        if (model === 'dflip') outputs.set(id, left)
        else if (++count === params.halfPeriod) {
          count = 0
          outputs.set(id, !prior)
        }
      }
      return prior !== outputs.get(id)
    })
  }

  function advance(elements: Array<(read: Read) => boolean>, read: Read) {
    let changed = false
    for (const update of elements) if (update(read)) changed = true
    return changed
  }
  return {
    output: (id: string) => outputs.get(id)!,
    timers: (read: Read) => advance(timers, read),
    registers: (read: Read) => advance(registers, read),
  }
}
