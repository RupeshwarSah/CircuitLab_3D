import type { DeviceModel } from '../registry/contracts'
import type { BoardLayoutId, HoleId } from './board'

export type ComponentId = string
export type WireId = string

type BatteryPin = 'positive' | 'negative'
type Terminal = 'a' | 'b'
type LedPin = 'anode' | 'cathode'

export interface PinRef {
  readonly componentId: ComponentId
  readonly pin: string
}

interface Placement<Kind extends string, Pin extends string> {
  readonly id: ComponentId
  readonly kind: Kind
  /** Clockwise in the board's top view, anchored at pin a or the LED anode. */
  readonly rotationDeg: 0 | 90 | 180 | 270
  readonly pins: Readonly<Record<Pin, HoleId>>
}

export type Device = Placement<'device', string> & {
  readonly model: DeviceModel
  readonly params: Readonly<Record<string, number>>
  readonly variant?: string | undefined
  readonly labels?: Readonly<Record<string, string>> | undefined
  readonly asset?: DeviceModel | undefined
}

export type Component =
  | Device
  | (Placement<'battery', BatteryPin> & { readonly voltageVolts: number })
  | (Placement<'resistor', Terminal> & { readonly resistanceOhms: number })
  | (Placement<'switch', Terminal> & { readonly closed: boolean })
  | (Placement<'led', LedPin> & { readonly forwardVoltageVolts: number })

export interface Wire {
  readonly id: WireId
  readonly start: HoleId
  readonly end: HoleId
  readonly color: string
  /** Routing above the board is visual only. */
  readonly bends: readonly {
    readonly xMm: number
    readonly yMm: number
    readonly heightMm: number
  }[]
}

export interface CircuitDocument {
  readonly schemaVersion: 1
  readonly boardLayoutId: BoardLayoutId
  readonly components: readonly Component[]
  readonly wires: readonly Wire[]
}
