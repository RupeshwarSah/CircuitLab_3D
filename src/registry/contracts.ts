// Board-local x,y in socket pitches, clockwise rotation about the first pin.
export const models = [
  'capacitor',
  'inductor',
  'potentiometer',
  'diode',
  'zener',
  'generator',
  'ac',
  'npn',
  'pnp',
  'nmos',
  'opamp',
  'comparator',
  'and',
  'or',
  'xor',
  'not',
  'timer',
  'dflip',
  'counter',
] as const
export type DeviceModel = (typeof models)[number]
export type Model = DeviceModel | 'resistor' | 'battery' | 'switch' | 'led'
export interface Parameter {
  label: string
  unit: string
  min: number
  max: number
  default: number
  choices?: readonly string[]
  integer?: boolean
}
export interface Definition {
  name: string
  category: string
  aliases: readonly string[]
  description: string
  pins: readonly { key: string; label: string; x: number; y: number }[]
  parameters: Readonly<Record<string, Parameter>>
  modes: readonly ('dc' | 'transient' | 'ac')[]
  asset: string
  prefix: string
  placement: 'fixed' | 'leads'
}
export interface Preset {
  model: Model
  params: Readonly<Record<string, number>>
  variant?: string | undefined
  labels?: Readonly<Record<string, string>> | undefined
  asset?: DeviceModel | undefined
}
