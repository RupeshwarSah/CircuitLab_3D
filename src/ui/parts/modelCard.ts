import { validParams, type Preset } from '../../registry'

// Parse a single numeric card. Never send the input to an interpreter or a simulator.
export function readModelCard(text: string): Preset {
  const error = 'Use one .MODEL name NMOS (LEVEL=1 VTO=2 KP=0.1) line with plain SI numbers.'
  if (text.length > 512 || /[\r\n]/.test(text)) throw Error(error)
  const match = /^\.model\s+([A-Za-z][A-Za-z0-9_]{0,63})\s+nmos\s*\(([^()]*)\)$/i.exec(text.trim())
  if (!match) throw Error(error)
  const values = new Map<string, number>()
  for (const pair of match[2]!
    .trim()
    .replace(/\s*=\s*/g, '=')
    .split(/\s+/)) {
    const field = /^(level|vto|kp)=([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/i.exec(pair)
    if (!field) throw Error(error)
    const key = field[1]!.toLowerCase()
    if (values.has(key)) throw Error(error)
    values.set(key, Number(field[2]))
  }
  const params = { threshold: values.get('vto')!, gain: values.get('kp')! }
  if (values.get('level') !== 1 || !validParams('nmos', params)) throw Error(error)
  return { model: 'nmos', variant: match[1], params }
}
