import { expect, test } from 'vitest'
import { readModelCard } from './modelCard'

test('reads an explicit level-one MOS threshold and transconductance', () => {
  expect(readModelCard('.MODEL MyFET NMOS (KP=4e-3 LEVEL = 1 VTO=2.5)')).toEqual({
    model: 'nmos',
    variant: 'MyFET',
    params: { gain: 0.004, threshold: 2.5 },
  })
})
test.each([
  '.include other',
  'KP=0.1 KP=1',
  'KP=0.1 W=2',
  'KP={1+2}',
  'KP=1m',
  'KP=-1',
  'KP=1e999',
  'KP=1)\n.end\n* (',
  'KP=0.1;run',
])('rejects unsupported model text %s', (s) => {
  expect(() => readModelCard('.model safe nmos (level=1 vto=1 ' + s + ')')).toThrow()
})
