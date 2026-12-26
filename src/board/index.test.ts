import { expect, test } from 'vitest'
import { board, holeById } from './index'

function hole(id: string) {
  const target = holeById.get(id)
  if (!target) throw new Error(`Missing hole ${id}`)
  return target
}

test('bb830 has 830 unique, addressable positions and 134 conductive groups', () => {
  expect(board.id).toBe('bb830')
  expect(board.holes).toHaveLength(830)
  expect(holeById.size).toBe(830)
  expect(new Set(board.holes.map(({ xMm, yMm }) => `${xMm},${yMm}`)).size).toBe(830)
  expect(new Set(board.holes.map(({ groupId }) => groupId)).size).toBe(134)
  expect(board.holes.every(({ xMm, yMm }) =>
    xMm > 0 && xMm < board.widthMm && yMm > 0 && yMm < board.heightMm,
  )).toBe(true)
})

test('A–E and F–J are separate five-hole strips with a three-pitch center trench', () => {
  for (let column = 1; column <= 63; column++) {
    const upper = hole(`A${column}`)
    const lower = hole(`F${column}`)
    expect(upper.groupId).not.toBe(lower.groupId)
    expect(upper.xMm).toBeCloseTo(4.26 + (column - 1) * 2.54, 10)
    for (const [i, letter] of Array.from('ABCDEFGHIJ').entries()) {
      const point = hole(letter + column)
      expect(point.groupId).toBe(i < 5 ? upper.groupId : lower.groupId)
      expect(point.xMm).toBe(upper.xMm)
      expect(point.yMm).toBeCloseTo(13.53 + (i < 5 ? i : i + 2) * 2.54, 10)
    }
  }
})

test.each(['top.plus', 'top.minus', 'bottom.plus', 'bottom.minus'])(
  '%s is split only between sockets 25 and 26',
  rail => {
    const left = hole(`${rail}.1`)
    const right = hole(`${rail}.26`)
    expect(left.groupId).not.toBe(right.groupId)
    for (let i = 1; i <= 50; i++) {
      const point = hole(`${rail}.${i}`)
      expect(point.groupId).toBe((i <= 25 ? left : right).groupId)
      expect(point.yMm).toBe(left.yMm)
      if (i > 1) {
        const spacing = i === 26 ? 10.16 : i % 5 === 1 ? 5.08 : 2.54
        expect(point.xMm - hole(`${rail}.${i - 1}`).xMm).toBeCloseTo(spacing, 10)
      }
    }
  },
)
