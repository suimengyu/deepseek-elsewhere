import { useText } from '../text.js'
import {
  SAMPLING_FIELDS,
  SAMPLING_META,
  type SamplingField,
} from './sampling.js'
import type { SamplingParams } from './types.js'
import styles from './SamplingControls.module.css'

type SamplingSource = 'session' | 'global' | 'default'

export const SamplingControls = ({
  value,
  sources,
  onChange,
  onClear,
  onReset,
  resetLabel,
}: {
  /** 实际发送的采样参数（会话覆盖全局后的结果）。 */
  value: SamplingParams
  /** 每个字段的值来自会话、全局还是模型默认。 */
  sources?: Partial<Record<SamplingField, SamplingSource>>
  onChange: (field: SamplingField, value: number) => void
  onClear?: (field: SamplingField) => void
  onReset?: () => void
  resetLabel?: string
}) => {
  const tx = useText()

  const formatValue = (field: SamplingField): string => {
    const current = value[field]
    if (current === undefined) {
      return tx('模型默认', 'Model default')
    }
    const meta = SAMPLING_META[field]
    const decimals = meta.integer
      ? 0
      : Math.min(3, (String(meta.step).split('.')[1] ?? '').length)
    const text = decimals > 0 ? current.toFixed(decimals) : String(current)
    return sources?.[field] === 'global'
      ? tx('{value}（全局）', '{value} (Global)', { value: text })
      : text
  }

  const clearable = (field: SamplingField): boolean =>
    value[field] !== undefined && sources?.[field] !== 'global'

  return (
    <div className={styles.body}>
      {SAMPLING_FIELDS.map((field) => {
        const meta = SAMPLING_META[field]
        const current = value[field]
        const label = tx(meta.zh, meta.en)
        return (
          <div className={styles.row} key={field}>
            <span className={styles.top}>
              <span>{label}</span>
              <span className={styles.controls}>
                <span className={styles.value}>{formatValue(field)}</span>
                {onClear && clearable(field) ? (
                  <button
                    type="button"
                    className={styles.clear}
                    onClick={(event) => {
                      event.preventDefault()
                      onClear(field)
                    }}
                  >
                    {tx('清除', 'Clear')}
                  </button>
                ) : null}
              </span>
            </span>
            {meta.integer ? (
              <input
                type="number"
                className={styles.input}
                aria-label={label}
                min={meta.min}
                max={meta.max}
                step={meta.step}
                placeholder={tx('模型默认', 'Model default')}
                value={current ?? ''}
                onChange={(event) => {
                  const raw = event.target.value.trim()
                  if (raw === '') {
                    onClear?.(field)
                    return
                  }
                  const next = Number(raw)
                  if (Number.isFinite(next)) {
                    onChange(field, next)
                  }
                }}
              />
            ) : (
              <input
                type="range"
                className={styles.slider}
                aria-label={label}
                min={meta.min}
                max={meta.max}
                step={meta.step}
                value={current ?? meta.fallback}
                onChange={(event) => onChange(field, Number(event.target.value))}
              />
            )}
          </div>
        )
      })}
      {onReset ? (
        <button type="button" className={styles.reset} onClick={onReset}>
          {resetLabel}
        </button>
      ) : null}
    </div>
  )
}
