import { models } from '../registry/contracts'
import { z } from 'zod'
import type { CircuitDocument, Component, Wire } from './circuit'

const id = z
  .string()
  .refine(
    (value) => value.length > 0 && value.trim() === value && !value.startsWith('@'),
    'Use a nonempty ID with no surrounding whitespace. The @ prefix is reserved.',
  )
const placement = { id, rotationDeg: z.literal([0, 90, 180, 270]) }
const terminals = z.strictObject({ a: id, b: id })

const component = z.discriminatedUnion('kind', [
  z.strictObject({
    ...placement,
    kind: z.literal('device'),
    model: z.enum(models),
    params: z.record(id, z.number()),
    pins: z.record(id, id),
    variant: z.string().trim().min(1).max(80).optional(),
    labels: z.record(id, z.string().trim().min(1).max(80)).optional(),
    asset: z.enum(models).optional(),
  }),
  z.strictObject({
    ...placement,
    kind: z.literal('battery'),
    pins: z.strictObject({ positive: id, negative: id }),
    voltageVolts: z.number(),
  }),
  z.strictObject({
    ...placement,
    kind: z.literal('resistor'),
    pins: terminals,
    resistanceOhms: z.number().positive('Resistance must be positive.'),
  }),
  z.strictObject({
    ...placement,
    kind: z.literal('switch'),
    pins: terminals,
    closed: z.boolean(),
  }),
  z.strictObject({
    ...placement,
    kind: z.literal('led'),
    pins: z.strictObject({ anode: id, cathode: id }),
    forwardVoltageVolts: z.number().positive('Forward voltage must be positive.'),
  }),
]) satisfies z.ZodType<Component>

const wire = z.strictObject({
  id,
  start: id,
  end: id,
  color: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a wire color in #rrggbb format.'),
  bends: z.array(
    z.strictObject({
      xMm: z.number(),
      yMm: z.number(),
      heightMm: z.number().nonnegative('A wire must stay above the board.'),
    }),
  ),
}) satisfies z.ZodType<Wire>

/** The board-specific checks in validateDocument also apply to imports. */
export const documentSchema = z.strictObject({
  schemaVersion: z.literal(1, 'Unsupported circuit schema version.'),
  boardLayoutId: id,
  components: z.array(component),
  wires: z.array(wire),
}) satisfies z.ZodType<CircuitDocument>
