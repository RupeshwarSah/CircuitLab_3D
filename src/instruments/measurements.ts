export function crossing(values: number[], level: number, falling: boolean, from = 1) {
  for (let i = from; i < values.length; i++) {
    const a = values[i - 1]!,
      b = values[i]!
    if (falling ? a > level && b <= level : a < level && b >= level) return i - 1 + (level - a) / (b - a)
  }
  return null
}

export function metrics(values: number[], step: number) {
  const min = Math.min(...values),
    max = Math.max(...values)
  const rms = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / values.length)
  const mid = (min + max) / 2
  const first = crossing(values, mid, false)
  const next = first === null ? null : crossing(values, mid, false, Math.ceil(first) + 1)
  return {
    min,
    max,
    rms,
    period: first !== null && next !== null && max - min > 1e-9 ? (next - first) * step : null,
  }
}

export function format(value: number) {
  return Number(value.toPrecision(5)).toString()
}

export function seconds(time: number) {
  return time >= 1
    ? format(time) + ' s'
    : time >= 0.000999999
      ? format(time * 1e3) + ' ms'
      : format(time * 1e6) + ' µs'
}

export function cutoff(hz: number[], db: number[]) {
  const index = db.findIndex((v, i) => i > 0 && v <= db[0]! - 10 * Math.log10(2))
  if (index < 1) return null
  const fraction = (db[0]! - 10 * Math.log10(2) - db[index - 1]!) / (db[index]! - db[index - 1]!)
  return hz[index - 1]! * (hz[index]! / hz[index - 1]!) ** fraction
}
