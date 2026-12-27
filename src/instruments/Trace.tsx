import { useState } from 'react'
import { format, metrics, seconds } from './measurements'
import styles from './Scope.module.css'

interface Series {
  values: number[]
  name: string
  unit: string
  scale: number
  offset: number
}
export function Trace({
  series,
  time,
  hz,
  initial,
}: {
  initial: number
  series: Series[]
  time: number
  hz?: number[]
}) {
  const [at, setAt] = useState(initial)
  const count = series[0]?.values.length ?? 0
  const cursor = Math.round(at * (count - 1))
  const step = time / (count - 1)
  return (
    <div>
      <svg
        className={styles.plot}
        viewBox="0 0 800 400"
        role="img"
        aria-label={hz ? 'Frequency response' : 'Measured traces'}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setAt(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)))
        }}
      >
        <defs>
          <pattern id="graticule" patternUnits="userSpaceOnUse" width="80" height="50">
            <path d="M80 0H0V50" stroke="#284448" strokeWidth="1.5" fill="none" />
            <path d="M16 0v3 M32 0v3 M48 0v3 M64 0v3" stroke="#39545d" />
          </pattern>
        </defs>
        <rect width="800" height="400" fill="url(#graticule)" />
        <path d="M0 200H800 M400 0V400" stroke="#51717b" strokeDasharray="4 4" />
        {series.map((s) => (
          <polyline
            key={s.name}
            stroke={s.name === 'A' ? '#ffcf64' : '#5ce0fc'}
            fill="none"
            strokeLinejoin="round"
            strokeWidth="2.2"
            points={s.values
              .map(
                (v, i) =>
                  ((800 * i) / (count - 1)).toFixed(2) +
                  ',' +
                  (200 - 50 * (v / s.scale + s.offset)).toFixed(2),
              )
              .join(' ')}
          />
        ))}
        <line x1={800 * at} x2={800 * at} y1="0" y2="400" stroke="#fff" strokeDasharray="3 6" />
      </svg>
      <div className={styles.axis}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i}>{hz ? format(hz[i * 80]!) + ' Hz' : seconds((time * i) / 5)}</span>
        ))}
      </div>
      {count > 0 ? (
        <>
          <input
            type="range"
            aria-label="Measurement cursor"
            min="0"
            max="1000"
            value={Math.round(at * 1000)}
            onChange={(e) => setAt(+e.target.value / 1000)}
          />
          <div className={styles.cursor}>
            Cursor · {hz ? format(hz[cursor]!) + ' Hz' : seconds(step * cursor)}
            {series.map((s) => (
              <strong key={s.name}>
                {' '}
                {s.name} {format(s.values[cursor]!)} {s.unit}
              </strong>
            ))}
          </div>
          {series.map((s) => {
            const m = metrics(s.values, step)
            return (
              <div className={styles.metrics} data-channel={s.name} key={s.name}>
                <b>{s.name}</b>
                {hz ? (
                  <span>
                    {s.name === 'A' ? 'Gain' : 'Phase'} · {s.scale} {s.unit}/div
                  </span>
                ) : (
                  <>
                    <span>
                      Min {format(m.min)} {s.unit}
                    </span>
                    <span>
                      Max {format(m.max)} {s.unit}
                    </span>
                    <span>
                      RMS {format(m.rms)} {s.unit}
                    </span>
                    {m.period && (
                      <span>
                        Period {seconds(m.period)} · {format(1 / m.period)} Hz
                      </span>
                    )}
                  </>
                )}
                {Math.max(Math.abs(m.min / s.scale + s.offset), Math.abs(m.max / s.scale + s.offset)) >
                  4 && <span>Off scale</span>}
              </div>
            )
          })}
        </>
      ) : (
        <p>Choose a probe connection to acquire a trace.</p>
      )}
    </div>
  )
}
