import { expect, test } from 'vitest'
import { board } from '../board'
import { parseDocument } from '../model'
import { defaults, models, registry, validParams, type Model } from './index'

const kinds: Model[] = ['resistor', 'led', 'battery', 'switch', ...models]

test('library keys and reference designators stay unique', () => {
  expect(Object.keys(registry).sort()).toEqual([...kinds].sort())
  expect(new Set(kinds.map((key) => registry[key].prefix)).size).toEqual(kinds.length)
})

test.each(kinds)('%s defaults and schema are consistent', (model) => {
  const { parameters, pins, modes } = registry[model]
  expect(modes).toContain('dc')
  expect(new Set(pins.map((p) => p.key)).size).toBe(pins.length)
  expect(new Set(pins.map((p) => [p.x, p.y].join(','))).size).toBe(pins.length)
  const params = defaults(model)
  expect(validParams(model, params)).toBe(true)
  expect(validParams(model, { ...params, unrecognized: 1 })).toBe(false)
  for (const [key, p] of Object.entries(parameters)) {
    for (const n of [p.min, p.max]) expect(validParams(model, { ...params, [key]: n })).toBe(true)
    for (const n of [NaN, Infinity, p.min - 1, p.max + 1])
      expect(validParams(model, { ...params, [key]: n })).toBe(false)
    if (p.choices) expect(p.choices.length).toBe(p.max + 1)
    if (p.choices || p.integer) expect(validParams(model, { ...params, [key]: p.min + 0.5 })).toBe(false)
    const missing = { ...params }
    delete missing[key]
    expect(validParams(model, missing)).toBe(false)
  }
})

test.each(models)('%s footprints survive all quarter turns and project validation', (model) => {
  const { pins, prefix } = registry[model]
  for (const rotationDeg of [0, 90, 180, 270]) {
    // Independent socket assignment along row A or column 12.
    const sockets = Object.fromEntries(
      pins.map(({ key, x }) => [
        key,
        rotationDeg === 0
          ? 'A' + (12 + x)
          : rotationDeg === 90
            ? 'ABCDE'[x] + '12'
            : rotationDeg === 180
              ? 'A' + (12 - x)
              : 'EDCBA'[x] + '12',
      ]),
    )
    const part = {
      kind: 'device',
      id: prefix + '1',
      model,
      rotationDeg,
      pins: sockets,
      params: defaults(model),
    }
    const doc = { boardLayoutId: board.id, schemaVersion: 1, wires: [], components: [part] }
    expect(parseDocument(doc, board)).toEqual(doc)
    const badPins = { ...sockets, [pins.at(-1)!.key]: 'J63' }
    expect(() => parseDocument({ ...doc, components: [{ ...part, pins: badPins }] }, board)).toThrow(
      /footprint/i,
    )
  }
})
