import { registry, type Model, type Preset } from '../../registry'
import styles from './Parts.module.css'

export function readParams(data: FormData, model: Model) {
  return Object.fromEntries(
    Object.keys(registry[model].parameters).map((key) => [key, Number(data.get(key))]),
  )
}

export function Parameters({ preset }: { preset: Preset }) {
  return (
    <div className={styles.params}>
      {Object.entries(registry[preset.model].parameters).map(([key, field]) => (
        <label key={key}>
          {field.label}
          {field.unit && ' (' + field.unit + ')'}
          {field.choices ? (
            <select name={key} defaultValue={preset.params[key]}>
              {field.choices.map((choice, i) => (
                <option key={choice} value={i}>
                  {choice}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              required
              name={key}
              min={field.min}
              max={field.max}
              step={field.integer ? 1 : 'any'}
              title={field.min + ' – ' + field.max + ' ' + field.unit}
              defaultValue={preset.params[key]}
            />
          )}
        </label>
      ))}
    </div>
  )
}
