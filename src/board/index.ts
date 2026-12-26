import type { BoardLayout, HoleId } from '../model/board'

type Hole = BoardLayout['holes'][number]

const widthMm = 166
const heightMm = 55
const pitchMm = 2.54

// Center both grids and round each point independently to avoid cumulative pitch error.
const x = (offset: number) => Number((widthMm / 2 + offset * pitchMm).toFixed(2))
const y = (offset: number) => Number((heightMm / 2 + offset * pitchMm).toFixed(2))

function makeHoles(): Hole[] {
  const holes: Hole[] = []
  for (const [row, letter] of Array.from('ABCDEFGHIJ').entries()) {
    // Two unpopulated rows in the center leave three pitches between E and F.
    const upper = row < 5
    const yMm = y(row - 5.5 + (upper ? 0 : 2))
    for (let column = 1; column <= 63; column++) {
      holes.push({
        id: letter + column,
        xMm: x(column - 32),
        yMm,
        groupId: `strip.${upper ? 'A-E' : 'F-J'}.${column}`,
      })
    }
  }

  for (const [rail, offset] of [
    ['top.plus', -9.5], ['top.minus', -8.5],
    ['bottom.plus', 8.5], ['bottom.minus', 9.5],
  ] as const) {
    for (let i = 0; i < 50; i++) {
      // Gaps between blocks of five are visual. Only the wider center gap splits the rail.
      const half = Math.floor(i / 25)
      holes.push({
        id: `${rail}.${i + 1}`,
        xMm: x(i + Math.floor(i / 5) + 2 * half - 30),
        yMm: y(offset),
        groupId: `${rail}.${half === 0 ? 'left' : 'right'}`,
      })
    }
  }
  return holes
}

export const board: BoardLayout = { id: 'bb830', widthMm, heightMm, pitchMm, holes: makeHoles() }
export const holeById: ReadonlyMap<HoleId, Hole> = new Map(board.holes.map(hole => [hole.id, hole]))
