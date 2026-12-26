import { ArrowRightLeft, ChevronDown, ChevronUp, Gauge, Unplug } from 'lucide-react'
import { useId, useState } from 'react'
import type { Measurement, MeterState, SolveId } from '../contracts'
import { currentReading, formatReading, modes, type MeterMode } from './readout'
import styles from './MeterPanel.module.css'

export { formatReading } from './readout'

type Probe = 'red' | 'black'

export interface MeterPanelProps {
  meter: MeterState
  measurement: Measurement | null
  solveId?: SolveId
  activeProbe: Probe | null
  onMode: (mode: MeterMode) => void
  onProbe: (probe: Probe) => void
  onSwap: () => void
  onClear: () => void
  onSeries: () => void
  seriesLabel?: string | undefined
}

function targetLabel(hole: string | null) {
  if (!hole) return 'Place'
  return hole.replace('bottom.', 'Btm ').replace('top.', 'Top ')
    .replace('plus.', '+').replace('minus.', '−')
}

function guidance(meter: MeterState, probe: Probe | null, result: Measurement | null) {
  if (probe) return `Choose a socket for the ${probe} probe.`
  if (result?.status === 'open') return 'Open circuit. No conductive path.'
  if (meter.connection === 'insertion') return 'Positive current flows into this pin.'
  if (meter.mode === 'current') return 'Probe a break in the circuit or insert at a pin.'
  if (meter.mode === 'resistance') return 'Measure with the battery disconnected.'
  if (!meter.red || !meter.black) return 'Select a probe, then a board socket.'
  return 'Voltage at red relative to black.'
}

export function MeterPanel({
  meter, measurement, solveId, activeProbe, onMode, onProbe, onSwap, onClear, onSeries, seriesLabel,
}: MeterPanelProps) {
  const [expanded, setExpanded] = useState(true)
  const titleId = useId()
  const result = currentReading(measurement, meter, solveId)
  const text = formatReading(result, meter.mode)
  const [digits, unit] = text.split(' ')
  const invalid = result?.status === 'invalid'
  const Chevron = expanded ? ChevronUp : ChevronDown

  function probeButton(color: Probe, hole: string | null) {
    const name = color === 'red' ? 'Red' : 'Black'
    return (
      <button
        type="button" className={styles.probe} aria-pressed={activeProbe === color}
        aria-label={`${name} probe`} aria-description={hole ?? 'Unplaced'}
        title={hole ? `Move ${color} probe from ${hole}` : `Place ${color} probe`}
        onClick={() => onProbe(color)}
      >
        <span className={styles[color]} />
        <span>{name}</span>
        <strong>{targetLabel(hole)}</strong>
      </button>
    )
  }

  return (
    <section className={styles.panel} aria-labelledby={titleId}>
      <div className={styles.header}>
        <Gauge size={17} aria-hidden="true" />
        <h2 id={titleId}>Digital multimeter</h2>
        <button type="button" className={styles.icon} aria-expanded={expanded}
          aria-label={expanded ? 'Collapse multimeter' : 'Expand multimeter'}
          onClick={() => setExpanded(!expanded)}>
          <Chevron size={16} />
        </button>
      </div>
      <div className={styles.lcd} data-compact={!expanded}>
        <div className={styles.range}>
          <span>{modes[meter.mode].name}</span>
          <span>{invalid ? 'Check' : 'Auto'}</span>
        </div>
        <output aria-label="Meter reading" aria-atomic="true" data-long={text.length > 9}>
          {digits}{unit && <span> {unit}</span>}
        </output>
      </div>
      {expanded && (
        <>
          <div role="group" aria-label="Measurement mode" className={styles.modes}>
            {(['voltage', 'current', 'resistance'] as const).map(mode => (
              <button key={mode} type="button" aria-pressed={meter.mode === mode}
                aria-label={modes[mode].name} title={modes[mode].name}
                onClick={() => onMode(mode)}>
                {modes[mode].unit}
                {mode !== 'resistance' && <span className={styles.dc} />}
              </button>
            ))}
          </div>
          {meter.connection === 'probes' ? (
            <>
              <div className={styles.leads}>
                <span>Probes</span>
                <button type="button" onClick={onClear} aria-label="Clear probes"
                  disabled={!meter.red && !meter.black && !activeProbe}>
                  <Unplug size={13} aria-hidden="true" /> Clear
                </button>
              </div>
              <div className={styles.probes}>
                {probeButton('red', meter.red)}
                <button type="button" className={styles.icon} onClick={onSwap}
                  aria-label="Swap probes" title="Swap probes" disabled={!meter.red && !meter.black}>
                  <ArrowRightLeft size={15} />
                </button>
                {probeButton('black', meter.black)}
              </div>
              {meter.mode === 'current' && (
                <button type="button" className={styles.series} onClick={onSeries}
                  aria-label="Insert in series" title={seriesLabel ?? 'Choose a component on the board'}>
                  Insert in series {seriesLabel && <span>{seriesLabel}</span>}
                </button>
              )}
            </>
          ) : (
            <>
              <div className={styles.insertion}>
                <span>In series</span>
                <strong>{meter.pin.componentId} · {meter.pin.pin}</strong>
              </div>
              <button type="button" className={styles.series} onClick={onClear}>
                <Unplug size={14} aria-hidden="true" /> Remove meter
              </button>
            </>
          )}
        </>
      )}
      {invalid ? <p role="alert" className={styles.warning}>{result.reason}</p>
        : expanded && <p className={styles.hint}>{guidance(meter, activeProbe, result)}</p>}
    </section>
  )
}
