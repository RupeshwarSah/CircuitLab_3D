// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { defaults } from '../../registry'
import { matches } from './Explorer'
import { assets, options, readVariants, writeVariants } from './variants'

afterEach(() => localStorage.clear())

test('part numbers and aliases resolve to supported models', () => {
  const entries = options([])
  expect(entries.filter((item) => matches(item, '2n3904')).map((entry) => entry.id)).toEqual(['npn'])
  expect(entries.filter((item) => matches(item, 'LM358 OP-AMP')).map((entry) => entry.id)).toEqual([
    'opamp',
  ])
  expect(entries.filter((item) => matches(item, 'NE555')).map((entry) => entry.id)).toEqual(['timer'])
})

test('a variant retains model, aliases and compatible appearance', () => {
  const preset = {
    model: 'potentiometer',
    params: { ...defaults('potentiometer'), position: 0.25 },
    variant: 'Quarter',
    labels: { a: 'top', w: 'tap', b: 'bottom' },
    asset: 'npn',
  } as const
  expect(assets(preset.model)).toContain('npn')
  writeVariants([preset])
  expect(readVariants()).toEqual([preset])
  for (const extra of [
    { params: { ...preset.params, position: 20 } },
    { asset: 'capacitor' },
    { labels: { invalid: 'tap' } },
    { script: 'unsafe' },
    { variant: '  ' },
  ]) {
    expect(() => writeVariants([{ ...preset, ...extra } as typeof preset])).toThrow()
    expect(readVariants()).toEqual([preset])
  }
})

test('damaged browser data cannot break the component list', () => {
  for (const value of ['broken', '{}', '[{"model":"unknown"}]']) {
    localStorage.setItem('circuitlab.variants.v1', value)
    expect(readVariants()).toEqual([])
  }
})
