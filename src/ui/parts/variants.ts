import { z } from 'zod'
import { defaults, models, registry, validParams, type Model, type Preset } from '../../registry'
import type { Entry } from './Explorer'
import { library } from './library'

export type Option = Entry & { preset: Preset | null }
const storageKey = 'circuitlab.variants.v1'
const modelKeys = Object.keys(registry) as Model[]
const text = z.string().trim().min(1).max(80)
const schema = z.strictObject({
  model: z.enum(modelKeys),
  variant: text,
  params: z.record(z.string(), z.number()),
  labels: z.record(z.string(), text).optional(),
  asset: z.enum(models).optional(),
})

export function assets(model: Model) {
  const pins = registry[model].pins
  return models.filter((candidate) => {
    const other = registry[candidate].pins
    return (
      pins.length === other.length && pins.every(({ x, y }, i) => x === other[i]?.x && y === other[i]?.y)
    )
  })
}

function parse(input: unknown): Preset {
  const item = schema.parse(input)
  const { model, params, asset, labels } = item
  const known = registry[model]
  if (
    !known.modes.length ||
    !validParams(model, params) ||
    (asset && !assets(model).includes(asset)) ||
    (labels && Object.keys(labels).some((key) => !known.pins.some((pin) => pin.key === key)))
  ) {
    throw new Error('Invalid variant')
  }
  return item
}

export function readVariants(): Preset[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(raw) ? raw.map(parse) : []
  } catch {
    return []
  }
}

export function writeVariants(variants: Preset[]) {
  localStorage.setItem(storageKey, JSON.stringify(variants.map(parse)))
}

export function options(variants: Preset[]): Option[] {
  const standard: Preset[] = modelKeys
    .filter((model) => registry[model].modes.length)
    .map((model) => ({ model, params: defaults(model) }))
  const items = [...variants, ...standard].map((preset) => {
    const { model, variant } = preset
    const definition = registry[model]
    const legacy = model in library ? library[model as keyof typeof library] : null
    return {
      preset,
      id: variant ? 'custom/' + variant : model,
      name: variant ?? legacy?.name ?? definition.name,
      category: variant ? 'My components' : definition.category,
      detail: variant ? definition.name : (legacy?.detail ?? definition.category),
      keywords: [definition.name, ...definition.aliases, model, legacy?.keywords].join(' '),
    }
  })
  return [...items, { id: 'wire', ...library.wire, category: 'Connections', preset: null }]
}
