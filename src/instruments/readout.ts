import type { Measurement, MeterState, SolveId } from '../contracts'

export type MeterMode = MeterState['mode']

export const modes = {
  voltage: { unit: 'V', name: 'DC voltage' },
  current: { unit: 'A', name: 'DC current' },
  resistance: { unit: 'Ω', name: 'Resistance' },
}

/** Hide old results even if a socket, pin or mode changes within one solve. */
export function currentReading(
  measurement: Measurement | null,
  meter: MeterState,
  solveId?: SolveId,
): Measurement | null {
  if (!measurement || (solveId !== undefined && measurement.solveId !== solveId)) return null
  const previous = measurement.meter
  if (previous.mode !== meter.mode) return null
  if (previous.connection === 'probes' && meter.connection === 'probes') {
    return previous.red === meter.red && previous.black === meter.black ? measurement : null
  }
  if (previous.connection === 'insertion' && meter.connection === 'insertion') {
    return previous.pin.componentId === meter.pin.componentId && previous.pin.pin === meter.pin.pin
      ? measurement
      : null
  }
  return null
}

const ranges = [
  [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''],
  [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'],
] as const

/** Four significant digits. Round before selecting a range so 999.99 mV becomes 1.000 V. */
export function formatReading(measurement: Measurement | null, mode = measurement?.meter.mode): string {
  if (!measurement || mode !== measurement.meter.mode) return '—'
  if (measurement.status === 'open') return 'OL'
  if (measurement.status !== 'reading' || !Number.isFinite(measurement.value)) return '—'
  const { value } = measurement
  const { unit } = modes[mode]
  const magnitude = Number(Math.abs(value).toPrecision(4))
  if (magnitude < 1e-12) return `0.000 ${unit}`
  const sign = value < 0 ? '-' : mode === 'resistance' ? '' : '+'
  if (magnitude >= 1e12) return `${sign}${Math.abs(value).toExponential(2)} ${unit}`
  const [factor, prefix] = ranges.find(([scale]) => magnitude >= scale) ?? [1, '']
  const digits = (magnitude / factor).toPrecision(4)
  return `${sign}${digits} ${prefix}${unit}`
}
