import { registry } from '../registry'
import type { SaveFile } from '../storage/contracts'
import { Explorer } from '../ui/parts/Explorer'
import styles from '../ui/parts/Explorer.module.css'
import { projects } from './projects'

interface Props {
  onOpen: (file: SaveFile) => void
  onClose: () => void
}

export function Gallery({ onOpen, onClose }: Props) {
  return (
    <Explorer title="Project gallery" entries={projects} onClose={onClose}>
      {({ file, objective, theory, instructions, checks }) => (
        <>
          <p>{objective}</p>
          <details>
            <summary>
              Parts and connections · {file.document.components.length} parts · {file.document.wires.length}{' '}
              wires
            </summary>
            <p>Use the listed sockets, then connect the jumpers.</p>
            <ol>
              {file.document.components.map((part) => (
                <li key={part.id}>
                  {part.id} · {registry[part.kind === 'device' ? part.model : part.kind].name} ·{' '}
                  {Object.entries(part.pins)
                    .map(([key, hole]) => key + ' ' + hole)
                    .join(', ')}
                </li>
              ))}
              {file.document.wires.map((wire) => (
                <li key={wire.id}>
                  {wire.id} · {wire.start} → {wire.end}
                </li>
              ))}
            </ol>
          </details>
          <h4>Prediction</h4>
          <p>{theory}</p>
          <h4>Measurement</h4>
          <p>{instructions}</p>
          <table>
            <tbody>
              {checks.map((check, i) => (
                <tr key={i}>
                  <td>
                    {check.red} + / {check.black} −
                  </td>
                  <td>
                    {check.mode === 'dc'
                      ? 'DC'
                      : check.mode === 'transient'
                        ? check.seconds + ' s'
                        : check.hz + ' Hz'}
                  </td>
                  <td>
                    {check.expected} {check.mode === 'ac' ? 'dB · ' + check.phase + '°' : 'V'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer>
            <small>Opens an editable copy</small>
            <button className={styles.primary} onClick={() => onOpen(file)}>
              Open project
            </button>
          </footer>
        </>
      )}
    </Explorer>
  )
}
