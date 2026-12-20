import { useText } from '../text.js'
import { TOP_P_RANGE, TEMPERATURE_RANGE } from './sampling.js'
import type { SamplingParams } from './types.js'
import styles from './SamplingControls.module.css'

type SamplingSource = 'session' | 'global' | 'default'

export const SamplingControls = ({
  value,
  sources,
  onChange,
  onReset,
  resetLabel,
}: {
  /** 实际发送的采样参数（会话覆盖全局后的结果）。 */
  value: SamplingParams
  /** 每个字段的值来自会话、全局还是模型默认。 */
  sources?: Partial<Record<keyof SamplingParams, SamplingSource>>
  onChange: (field: keyof SamplingParams, value: number) => void
  onReset?: () => void
  resetLabel?: string
}) => {
  const tx = useText()

  const display = (field: keyof SamplingParams): string => {
    const current = value[field]
    if (current === undefined) {
      return tx('模型默认', 'Model default')
    }
    const text = field === 'temperature' ? current.toFixed(1) : current.toFixed(2)
    return sources?.[field] === 'global'
      ? tx('{value}（全局）', '{value} (Global)', { value: text })
      : text
  }

  return (
    <div className={styles.body}>
      <label className={styles.row}>
        <span className={styles.top}>
          <span>{tx('温度', 'Temperature')}</span>
          <span className={styles.value}>{display('temperature')}</span>
        </span>
        <input
          type="range"
          className={styles.slider}
          aria-label={tx('温度', 'Temperature')}
          min={TEMPERATURE_RANGE.min}
          max={TEMPERATURE_RANGE.max}
          step={TEMPERATURE_RANGE.step}
          value={value.temperature ?? TEMPERATURE_RANGE.fallback}
          onChange={(event) => onChange('temperature', Number(event.target.value))}
        />
      </label>
      <label className={styles.row}>
        <span className={styles.top}>
          <span>Top-P</span>
          <span className={styles.value}>{display('topP')}</span>
        </span>
        <input
          type="range"
          className={styles.slider}
          aria-label="Top-P"
          min={TOP_P_RANGE.min}
          max={TOP_P_RANGE.max}
          step={TOP_P_RANGE.step}
          value={value.topP ?? TOP_P_RANGE.fallback}
          onChange={(event) => onChange('topP', Number(event.target.value))}
        />
      </label>
      {onReset ? (
        <button type="button" className={styles.reset} onClick={onReset}>
          {resetLabel}
        </button>
      ) : null}
    </div>
  )
}
