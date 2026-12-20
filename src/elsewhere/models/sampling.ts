import type { SamplingParams } from './types.js'

export type SamplingField = keyof SamplingParams

export type SamplingFieldMeta = {
  min: number
  max: number
  step: number
  fallback: number
  integer?: boolean
  zh: string
  en: string
}

/** 所有可调采样参数；未设置表示跟随全局或模型默认。 */
export const SAMPLING_FIELDS: ReadonlyArray<SamplingField> = [
  'temperature',
  'topP',
  'topK',
  'minP',
  'frequencyPenalty',
  'presencePenalty',
  'repetitionPenalty',
  'seed',
]

export const SAMPLING_META: Record<SamplingField, SamplingFieldMeta> = {
  temperature: { min: 0, max: 2, step: 0.1, fallback: 1, zh: '温度', en: 'Temperature' },
  topP: { min: 0, max: 1, step: 0.05, fallback: 1, zh: 'Top-P', en: 'Top-P' },
  topK: { min: 0, max: 1000, step: 1, fallback: 40, integer: true, zh: 'Top-K', en: 'Top-K' },
  minP: { min: 0, max: 1, step: 0.01, fallback: 0, zh: 'Min-P', en: 'Min-P' },
  frequencyPenalty: {
    min: -2,
    max: 2,
    step: 0.1,
    fallback: 0,
    zh: '频率惩罚',
    en: 'Frequency penalty',
  },
  presencePenalty: {
    min: -2,
    max: 2,
    step: 0.1,
    fallback: 0,
    zh: '存在惩罚',
    en: 'Presence penalty',
  },
  repetitionPenalty: {
    min: 0,
    max: 2,
    step: 0.1,
    fallback: 1,
    zh: '重复惩罚',
    en: 'Repetition penalty',
  },
  seed: {
    min: 0,
    max: 2_147_483_647,
    step: 1,
    fallback: 0,
    integer: true,
    zh: '随机种子',
    en: 'Seed',
  },
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

/** 校验并限制采样参数范围；无效字段会被丢弃。 */
export const normalizeSampling = (value: unknown): SamplingParams => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }
  const record = value as Record<string, unknown>
  const normalized: SamplingParams = {}
  for (const field of SAMPLING_FIELDS) {
    const raw = finiteNumber(record[field])
    if (raw === undefined) {
      continue
    }
    const meta = SAMPLING_META[field]
    normalized[field] = clamp(meta.integer ? Math.round(raw) : raw, meta.min, meta.max)
  }
  return normalized
}

export const hasSampling = (sampling?: SamplingParams): boolean => countSampling(sampling) > 0

export const countSampling = (sampling?: SamplingParams): number => {
  if (!sampling) {
    return 0
  }
  return SAMPLING_FIELDS.reduce(
    (count, field) => count + (sampling[field] !== undefined ? 1 : 0),
    0
  )
}

/** 会话字段覆盖全局字段；未设置的字段继续继承。 */
export const mergeSampling = (
  sessionSampling?: SamplingParams,
  globalSampling?: SamplingParams
): SamplingParams => ({
  ...normalizeSampling(globalSampling),
  ...normalizeSampling(sessionSampling),
})

/** 删除单个字段；用于会话逐项恢复跟随全局。 */
export const clearSamplingField = (
  sampling: SamplingParams,
  field: SamplingField
): SamplingParams => {
  const next: SamplingParams = {}
  for (const key of SAMPLING_FIELDS) {
    const value = sampling[key]
    if (key !== field && value !== undefined) {
      next[key] = value
    }
  }
  return next
}
