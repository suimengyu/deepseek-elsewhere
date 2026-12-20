import type { SamplingParams } from '../../elsewhere/models/types.js'
import { clearSamplingField, SAMPLING_FIELDS, type SamplingField } from '../../elsewhere/models/sampling.js'

export type SamplingWireField =
  | 'temperature'
  | 'top_p'
  | 'top_k'
  | 'min_p'
  | 'frequency_penalty'
  | 'presence_penalty'
  | 'repetition_penalty'
  | 'seed'

export const SAMPLING_WIRE_NAMES: Record<SamplingField, SamplingWireField> = {
  temperature: 'temperature',
  topP: 'top_p',
  topK: 'top_k',
  minP: 'min_p',
  frequencyPenalty: 'frequency_penalty',
  presencePenalty: 'presence_penalty',
  repetitionPenalty: 'repetition_penalty',
  seed: 'seed',
}

export const ALL_SAMPLING_FIELDS: readonly SamplingField[] = SAMPLING_FIELDS
export const MESSAGE_SAMPLING_FIELDS: readonly SamplingField[] = [
  'temperature',
  'topP',
  'topK',
]
export const OFFICIAL_DEEPSEEK_SAMPLING_FIELDS: readonly SamplingField[] = [
  'temperature',
  'topP',
  'frequencyPenalty',
  'presencePenalty',
]
export const OFFICIAL_DEEPSEEK_MESSAGE_SAMPLING_FIELDS: readonly SamplingField[] = [
  'temperature',
  'topP',
]

export const samplingFieldsFor = (
  sampling: SamplingParams | undefined,
  fields: readonly SamplingField[]
): Partial<Record<SamplingWireField, number>> => {
  const result: Partial<Record<SamplingWireField, number>> = {}
  if (!sampling) {
    return result
  }
  for (const field of fields) {
    const value = sampling[field]
    if (value !== undefined) {
      result[SAMPLING_WIRE_NAMES[field]] = value
    }
  }
  return result
}

export const samplingFieldsInMessage = (message: string): SamplingField[] =>
  SAMPLING_FIELDS.filter((field) =>
    new RegExp(`\\b${SAMPLING_WIRE_NAMES[field]}\\b`, 'i').test(message)
  )

export const withoutSamplingFields = (
  sampling: SamplingParams | undefined,
  fields: readonly SamplingField[]
): SamplingParams | undefined => {
  let next = sampling
  for (const field of fields) {
    if (next?.[field] !== undefined) {
      next = clearSamplingField(next, field)
    }
  }
  return next && Object.keys(next).length > 0 ? next : undefined
}
