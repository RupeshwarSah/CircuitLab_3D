import { expect, test } from 'vitest'
import { board } from '../board'
import { adjacentHole } from './navigation'

test('every terminal and rail socket can be reached with the arrow keys', () => {
  const visited = new Set([adjacentHole(null, 'ArrowDown')])
  for (const id of visited) {
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      visited.add(adjacentHole(id, key))
    }
  }
  expect(visited).toEqual(new Set(board.holes.map(hole => hole.id)))
})

test.each([
  ['A1', 'ArrowLeft', 'A1'],
  ['A1', 'ArrowUp', 'top.minus.1'],
  ['A32', 'ArrowUp', 'top.minus.25'],
  ['top.minus.26', 'ArrowDown', 'A34'],
  ['E15', 'ArrowDown', 'F15'],
  ['F18', 'ArrowUp', 'E18'],
  ['J63', 'ArrowDown', 'bottom.plus.50'],
  ['bottom.minus.50', 'ArrowDown', 'bottom.minus.50'],
  ['top.plus.25', 'ArrowRight', 'top.plus.26'],
])('%s + %s reaches %s in physical board order', (from, key, to) => {
  expect(adjacentHole(from, key)).toBe(to)
})
