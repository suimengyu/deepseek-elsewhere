import type { SamplingParams } from './types.js'

export const TEMPERATURE_RANGE = { min: 0, max: 2, step: 0.1, fallback: 1 } as const
export const TOP_P_RANGE = { min: 0, max: 1, step: 0.05, fallback: 1 } as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

/** 校验并限制采样参数范围；无效字段会被丢弃。 */
export const normalizeSampling = (value: unknown): SamplingParams => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }
  const record = value as Record<string, unknown>
  const temperature = finiteNumber(record.temperature)
  const topP = finiteNumber(record.topP)
  return {
    ...(temperature !== undefined
      ? { temperature: clamp(temperature, TEMPERATURE_RANGE.min, TEMPERATURE_RANGE.max) }
      : {}),
    ...(topP !== undefined ? { topP: clamp(topP, TOP_P_RANGE.min, TOP_P_RANGE.max) } : {}),
  }
}

export const hasSampling = (sampling?: SamplingParams): boolean =>
  sampling?.temperature !== undefined || sampling?.topP !== undefined

/** 会话字段覆盖全局字段；未设置的字段继续继承。 */
export const mergeSampling = (
  sessionSampling?: SamplingParams,
  globalSampling?: SamplingParams
): SamplingParams => {
  const override = normalizeSampling(sessionSampling)
  const base = normalizeSampling(globalSampling)
  return {
    ...base,
    ...override,
  }
}
