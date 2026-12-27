import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, X } from 'lucide-react'
import { board } from '../board'
import { holes, type Lab, type LabState } from '../lab/state'
import { registry } from '../registry'
import { transient, frequencyResponse, type Probe } from '../sim/advanced'
import { crossing, cutoff, format, seconds } from './measurements'
import { Trace } from './Trace'
import styles from './Scope.module.css'

const modes = ['Oscilloscope', 'AC sweep', 'Logic analyzer']
const scales = [
  1e-6, 1e-5, 1e-4, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 500,
]
const times = [
  1e-7,
  2e-7,
  5e-7,
  ...[1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1].flatMap((t) => [t, t * 2, t * 5]),
]
const channels = ['A', 'B']
const options = board.holes.map((h) => <option key={h.id}>{h.id}</option>)
function pair(
  plus: string | null | undefined,
  minus: string | null | undefined,
  current: string,
): Probe | null {
  if (current) return { current }
  return plus && minus ? { red: plus, black: minus } : null
}
export function Scope({ lab, state }: { lab: Lab; state: LabState }) {
  const {
    scopeProbes: p,
    scopeOpen: open,
    history: { document },
  } = state
  const ref = useRef<HTMLDialogElement>(null)
  const { scopeSetup: setup } = state
  const [mode, setMode] = useState(setup?.frequency ? 1 : 0)
  const [time, setTime] = useState((setup?.seconds ?? 0) > 0.01 ? 0.05 : 0.0005)
  const [trigger, setTrigger] = useState('Free')
  const [level, setLevel] = useState(0)
  const [threshold, setThreshold] = useState(2.5)
  const [scale, setScale] = useState([setup?.scale ?? 1, 1])
  const [currents, setCurrents] = useState(['', ''])
  const [excitation, setExcitation] = useState('')
  const [start, setStart] = useState(setup?.frequency ? setup.frequency / 100 : 1)
  const [stop, setStop] = useState(setup?.frequency ? setup.frequency * 100 : 100000)
  const ac = mode === 1,
    logic = mode === 2
  const sources = document.components.filter(
    (c) => c.kind === 'battery' || (c.kind === 'device' && (c.model === 'generator' || c.model === 'ac')),
  )
  const sourceId = String(sources.find((c) => c.id === excitation)?.id ?? sources[0]?.id ?? '')
  const close = () => lab.store.setState({ scopeOpen: false })
  useEffect(() => {
    if (!open) return
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [open])
  const probes = useMemo(
    () => channels.map((_, i) => pair(p[2 * i], p[2 * i + 1], ac || logic ? '' : currents[i]!)),
    [p, currents, ac, logic],
  )
  const frequencies = useMemo(
    () => Array.from({ length: 401 }, (_, i) => start * (stop / start) ** (i / 400)),
    [start, stop],
  )
  const sweep = useMemo(
    () =>
      open && ac && probes[0] && start > 0 && stop > start
        ? frequencyResponse(document, { frequencies, sourceId, probe: probes[0] })
        : null,
    [open, ac, probes, start, stop, document, frequencies, sourceId],
  )
  const capture = useMemo(() => {
    if (!open || ac || !probes.some(Boolean)) return null
    const result = transient(document, {
      duration: time * 20,
      samples: 4001,
      probes: probes.filter((pr): pr is Probe => !!pr),
    })
    let next = 0
    return { ...result, traces: probes.map((pr) => (pr ? (result.traces[next++] ?? null) : null)) }
  }, [open, ac, document, time, probes])
  if (!open) return null
  const triggerSignal = capture?.traces[trigger.startsWith('B') ? 1 : 0]
  const edge =
    trigger === 'Free' ? 0 : triggerSignal ? crossing(triggerSignal, level, trigger.endsWith('↓')) : null
  const locked = edge !== null && edge <= 2000
  const first = locked ? Math.round(edge) : 0
  const timeSeries = (capture?.traces ?? []).flatMap((trace, i) => {
    if (!trace) return []
    const values = trace.slice(first, first + 2001)
    return [
      {
        name: channels[i]!,
        values: logic ? values.map((v) => Number(v > threshold)) : values,
        unit: logic ? 'bit' : currents[i] ? 'A' : 'V',
        scale: logic ? 0.5 : scale[i]!,
        offset: logic ? 1 - i * 4 : 0,
      },
    ]
  })
  const fc = sweep ? cutoff(frequencies, sweep.magnitudeDb) : null
  const series = ac
    ? sweep?.magnitudeDb.length
      ? [
          { name: 'A', values: sweep.magnitudeDb, unit: 'dB', scale: 20, offset: 0 },
          { name: 'B', values: sweep.phaseDeg, unit: '°', scale: 45, offset: 0 },
        ]
      : []
    : timeSeries
  function connect(i: number, plus: string | null, minus: string | null, current = '') {
    setCurrents(currents.map((v, j) => (i === j ? current : v)))
    lab.store.setState({ scopeProbes: p.map((v, j) => (j === 2 * i ? plus : j === 2 * i + 1 ? minus : v)) })
  }
  return (
    <dialog ref={ref} aria-label="Signal instruments" className={styles.window} onCancel={close}>
      <header>
        <Activity size={21} />
        <strong>Signal instruments</strong>
        <button onClick={close} aria-label="Close instruments">
          <X size={18} />
        </button>
      </header>
      <nav>
        {modes.map((name, i) => (
          <button key={name} aria-pressed={i === mode} onClick={() => setMode(i)}>
            {name}
          </button>
        ))}
      </nav>
      <main>
        <section>
          <Trace
            initial={setup?.seconds ? setup.seconds / (setup.seconds > 0.01 ? 0.5 : 0.005) : 0.5}
            time={time * 10}
            series={series}
            {...(ac ? { hz: frequencies } : {})}
          />
          {ac && fc !== null && <p>−3 dB from start · {format(fc)} Hz</p>}
          {ac && start >= stop && <p>Stop frequency must exceed start.</p>}
          {ac && start <= 0 && <p>Use a positive start frequency.</p>}
          {!ac && trigger !== 'Free' && (
            <p>{locked ? 'Triggered' : 'No trigger in first window · free run'}</p>
          )}
          <div role="status">{(sweep ?? capture)?.diagnostics.join(' ')}</div>
        </section>
        <aside>
          {channels.slice(0, ac ? 1 : 2).map((name, i) => (
            <fieldset key={name}>
              <legend>{ac ? 'Output' : 'Channel ' + name}</legend>
              <div>
                <select
                  aria-label={name + ' connection'}
                  value=""
                  onChange={(e) => {
                    const part = document.components[+e.target.value]!
                    const pins = holes(part)
                    connect(i, pins[0]!, pins.at(-1)!)
                  }}
                >
                  <option value="" disabled>
                    Across component…
                  </option>
                  {document.components.map((c, j) => (
                    <option key={c.id} value={j}>
                      {c.id} · {registry[c.kind === 'device' ? c.model : c.kind].name} ({holes(c)[0]} →{' '}
                      {holes(c).at(-1)})
                    </option>
                  ))}
                </select>
                <button aria-label={'Disconnect ' + name} onClick={() => connect(i, null, null)}>
                  Off
                </button>
              </div>
              <div>
                {['+', '−'].map((sign, k) => (
                  <label key={sign}>
                    {name} {sign}
                    <select
                      aria-label={name + ' ' + sign}
                      value={p[2 * i + k] ?? ''}
                      onChange={(e) =>
                        connect(
                          i,
                          k ? (p[2 * i] ?? null) : e.target.value || null,
                          k ? e.target.value || null : (p[2 * i + 1] ?? null),
                        )
                      }
                    >
                      <option value="">Open</option>
                      {options}
                    </select>
                  </label>
                ))}
              </div>
              {!ac && !logic && (
                <div>
                  <label>
                    Probe
                    <select
                      aria-label={name + ' probe'}
                      value={currents[i]}
                      onChange={(e) => connect(i, null, null, e.target.value)}
                    >
                      <option value="">Voltage</option>
                      {document.components
                        .filter((c) => c.kind !== 'switch')
                        .map((c) => (
                          <option value={c.id} key={c.id}>
                            I · {c.id}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {currents[i] ? 'A' : 'V'} / div
                    <select
                      aria-label={name + ' scale'}
                      value={scale[i]}
                      onChange={(e) => setScale(scale.map((v, j) => (i === j ? +e.target.value : v)))}
                    >
                      {scales.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </fieldset>
          ))}
          {ac ? (
            <fieldset>
              <legend>Log sweep</legend>
              <label>
                Drive source
                <select value={sourceId} onChange={(e) => setExcitation(e.target.value)}>
                  {sources.map((c) => (
                    <option key={c.id}>{c.id}</option>
                  ))}
                </select>
              </label>
              <div>
                <label>
                  Start Hz
                  <input type="number" min="0" value={start} onChange={(e) => setStart(+e.target.value)} />
                </label>
                <label>
                  Stop Hz
                  <input type="number" value={stop} onChange={(e) => setStop(+e.target.value)} />
                </label>
              </div>
              <p>Unit AC excitation · linear circuits only</p>
            </fieldset>
          ) : (
            <fieldset>
              <legend>Acquisition</legend>
              <label>
                Time / div
                <select value={time} onChange={(e) => setTime(+e.target.value)}>
                  {times.map((t) => (
                    <option key={t} value={t}>
                      {seconds(t)}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <label>
                  Trigger
                  <select value={trigger} onChange={(e) => setTrigger(e.target.value)}>
                    {['Free', 'A ↑', 'A ↓', 'B ↑', 'B ↓'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Level
                  <input
                    type="number"
                    step="any"
                    defaultValue={level}
                    onChange={(e) => setLevel(+e.target.value)}
                  />
                </label>
              </div>
              {logic && (
                <label>
                  Logic threshold (V)
                  <input
                    type="number"
                    defaultValue={threshold}
                    step="any"
                    onChange={(e) => setThreshold(+e.target.value)}
                  />
                </label>
              )}
            </fieldset>
          )}
        </aside>
      </main>
      <footer>
        Each acquisition starts at t = 0 with the component initial values. The DC meter is excluded. Use
        the inspector to edit a source.
      </footer>
    </dialog>
  )
}
