import { parseSaveFile } from '../storage/files'
import type { Entry } from '../ui/parts/Explorer'
import type { SaveFile } from '../storage/contracts'

type Check = { red: string; black: string; expected: number; observed: number } & (
  { mode: 'dc' } | { mode: 'transient'; seconds: number } | { mode: 'ac'; hz: number; phase: number }
)
interface Guide {
  category: string
  objective: string
  theory: string
  instructions: string
  checks: Check[]
}

export interface Project extends Guide, Entry {
  file: SaveFile
}

const files = import.meta.glob<unknown>('../../projects/*/*/circuit.json', {
  eager: true,
  import: 'default',
})
const guides = import.meta.glob<Guide>('../../projects/*/*/guide.json', { eager: true, import: 'default' })
const order = [
  'ohm',
  'divider',
  'pot',
  'kirchhoff',
  'bridge',
  'thevenin',
  'superposition',
  'sine',
  'rc-charge',
  'rc-discharge',
  'low-pass',
  'high-pass',
  'rl',
  'resonance',
]

export const projects: Project[] = Object.entries(files)
  .map(([path, raw]) => {
    const file = parseSaveFile(raw)
    const guide = guides[path.replace('circuit.json', 'guide.json')]!
    return {
      ...guide,
      id: file.id,
      name: file.name,
      file,
      detail: guide.category,
      keywords: [file.id, guide.objective, guide.theory].join(' '),
    }
  })
  .sort(
    (a, b) =>
      (order.includes(a.id) ? order.indexOf(a.id) : 100) -
      (order.includes(b.id) ? order.indexOf(b.id) : 100),
  )
