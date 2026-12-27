import { Activity, Crosshair } from 'lucide-react'
import { seconds } from '../instruments/measurements'
import type { Lab } from '../lab/state'
import { projects } from './projects'
import styles from './Guide.module.css'

export function Guide({ id, lab }: { id: string; lab: Lab }) {
  const project = projects.find((item) => item.id === id)
  if (!project) return null
  return (
    <details open className={styles.guide}>
      <summary>{project.name}</summary>
      <p>{project.objective}</p>
      <details>
        <summary>Theory</summary>
        <p>{project.theory}</p>
      </details>
      <p>{project.instructions}</p>
      <h4>Connect probes · prediction</h4>
      {project.checks.map((check, i) => {
        const { red, black, mode, expected } = check
        const signal = mode !== 'dc'
        return (
          <button
            key={i}
            onClick={() => {
              if (!signal) {
                lab.connectVoltage(red, black)
                return
              }
              const { scopeSetup } = lab.store.getState()
              lab.store.setState({
                scopeOpen: true,
                scopeProbes: [red, black, null, null],
                scopeSetup: {
                  id: (scopeSetup?.id ?? 0) + 1,
                  frequency: mode === 'ac' ? check.hz : null,
                  seconds: mode === 'transient' ? check.seconds : null,
                  scale: Math.abs(expected) > 7 ? 5 : 2,
                },
              })
            }}
          >
            {signal ? <Activity size={15} /> : <Crosshair size={15} />}
            <span>
              {red} + / {black} −
              <small>
                {mode === 'ac' ? check.hz + ' Hz' : mode === 'transient' ? seconds(check.seconds) : 'DC'}
              </small>
            </span>
            <strong>
              {expected} {mode === 'ac' ? 'dB' : 'V'}
            </strong>
          </button>
        )
      })}
    </details>
  )
}
