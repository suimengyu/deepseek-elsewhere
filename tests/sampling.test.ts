import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ApiError,
  clearUnsupportedSamplingCache,
  customMessagesRequest,
  openCustomChatWithFallback,
  serializeOfficialAnthropicBody,
} from '../src/services/api/client.js'
import { openAIRequest } from '../src/services/api/openaiChat.js'
import type { CreateMessageRequest } from '../src/services/api/types.js'
import { mergeSessions } from '../src/services/chat/history/mergeSessions.js'
import type { Session } from '../src/services/chat/types.js'
import { mergeSampling, normalizeSampling } from '../src/elsewhere/models/sampling.js'

const baseBody: CreateMessageRequest = {
  model: 'test-model',
  max_tokens: 4096,
  system: 'System rule',
  messages: [{ role: 'user', content: 'Hello' }],
  thinking: { type: 'enabled' },
  reasoningEffort: 'auto',
}

const sampling = {
  temperature: 0.7,
  topP: 0.9,
  topK: 40,
  minP: 0.05,
  frequencyPenalty: 0.2,
  presencePenalty: 0.3,
  repetitionPenalty: 1.1,
  seed: 42,
}

describe('Sampling parameters', () => {
  it('normalizes and merges global and session sampling values', () => {
    assert.deepEqual(
      normalizeSampling({
        temperature: 9,
        topP: -1,
        topK: 10.6,
        minP: 2,
        frequencyPenalty: -9,
        presencePenalty: 9,
        repetitionPenalty: 0,
        seed: 4.4,
      }),
      {
        temperature: 2,
        topP: 0,
        topK: 11,
        minP: 1,
        frequencyPenalty: -2,
        presencePenalty: 2,
        repetitionPenalty: 0,
        seed: 4,
      }
    )
    assert.deepEqual(normalizeSampling({ temperature: '0.5', topP: Number.NaN }), {})
    assert.deepEqual(mergeSampling({ topP: 0.5, topK: 20 }, { temperature: 0.7, topP: 0.9 }), {
      temperature: 0.7,
      topP: 0.5,
      topK: 20,
    })
  })

  it('serializes Anthropic Messages fields and keeps official sampling conservative', () => {
    const customDisabled = customMessagesRequest({
      ...baseBody,
      thinking: { type: 'disabled' },
      sampling,
    }) as Record<string, unknown>
    assert.equal(customDisabled.temperature, 0.7)
    assert.equal(customDisabled.top_p, 0.9)
    assert.equal(customDisabled.top_k, 40)
    assert.equal('min_p' in customDisabled, false)
    assert.equal('frequency_penalty' in customDisabled, false)

    const customEnabled = customMessagesRequest({
      ...baseBody,
      thinking: { type: 'enabled' },
      sampling,
    }) as Record<string, unknown>
    assert.equal('temperature' in customEnabled, false)
    assert.equal('top_p' in customEnabled, false)
    assert.equal('top_k' in customEnabled, false)

    const officialDisabled = JSON.parse(
      serializeOfficialAnthropicBody({
        ...baseBody,
        thinking: { type: 'disabled' },
        sampling,
      })
    ) as Record<string, unknown>
    assert.equal(officialDisabled.temperature, 0.7)
    assert.equal(officialDisabled.top_p, 0.9)
    assert.equal('top_k' in officialDisabled, false)
    assert.equal('min_p' in officialDisabled, false)

    const officialEnabled = JSON.parse(
      serializeOfficialAnthropicBody({ ...baseBody, thinking: { type: 'enabled' }, sampling })
    ) as Record<string, unknown>
    assert.equal('temperature' in officialEnabled, false)
    assert.equal('top_p' in officialEnabled, false)
  })

  it('serializes all custom OpenAI sampling fields and keeps official fields narrow', () => {
    const customChat = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      false
    ) as Record<string, unknown>
    assert.equal(customChat.temperature, 0.7)
    assert.equal(customChat.top_p, 0.9)
    assert.equal(customChat.top_k, 40)
    assert.equal(customChat.min_p, 0.05)
    assert.equal(customChat.frequency_penalty, 0.2)
    assert.equal(customChat.presence_penalty, 0.3)
    assert.equal(customChat.repetition_penalty, 1.1)
    assert.equal(customChat.seed, 42)

    const customResponses = openAIRequest(
      'responses',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      false
    ) as Record<string, unknown>
    assert.equal(customResponses.top_k, 40)
    assert.equal(customResponses.min_p, 0.05)
    assert.equal(customResponses.repetition_penalty, 1.1)
    assert.equal(customResponses.seed, 42)

    const officialChatEnabled = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal('temperature' in officialChatEnabled, false)
    assert.equal('top_p' in officialChatEnabled, false)
    assert.equal('frequency_penalty' in officialChatEnabled, false)

    const officialChatDisabled = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'disabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal(officialChatDisabled.temperature, 0.7)
    assert.equal(officialChatDisabled.top_p, 0.9)
    assert.equal(officialChatDisabled.frequency_penalty, 0.2)
    assert.equal(officialChatDisabled.presence_penalty, 0.3)
    assert.equal('top_k' in officialChatDisabled, false)
    assert.equal('min_p' in officialChatDisabled, false)
    assert.equal('repetition_penalty' in officialChatDisabled, false)
    assert.equal('seed' in officialChatDisabled, false)

    const officialResponsesEnabled = openAIRequest(
      'responses',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal('temperature' in officialResponsesEnabled, false)
    assert.equal('top_p' in officialResponsesEnabled, false)
    assert.equal('seed' in officialResponsesEnabled, false)
  })

  it('removes unsupported custom endpoint sampling fields and caches the fallback', async () => {
    clearUnsupportedSamplingCache()
    const signal = new AbortController().signal
    const config = {
      endpoint: 'https://proxy.example/v1/chat/completions',
      format: 'chat' as const,
    }
    const seen: Array<CreateMessageRequest['sampling']> = []
    await openCustomChatWithFallback({
      config,
      body: { ...baseBody, model: 'custom-deepseek', sampling },
      signal,
      deepSeek: false,
      openAttempt: async (requestBody) => {
        seen.push(requestBody.sampling)
        if (requestBody.sampling?.topK !== undefined) {
          throw new ApiError('http', 'Unknown parameter: top_k', 400)
        }
        if (requestBody.sampling?.minP !== undefined) {
          throw new ApiError('http', 'Unsupported parameter: min_p', 400)
        }
        return new Response('ok', { status: 200 })
      },
    })
    assert.equal(seen.length, 3)
    assert.equal(seen[0]?.topK, 40)
    assert.equal(seen[1]?.topK, undefined)
    assert.equal(seen[1]?.minP, 0.05)
    assert.equal(seen[2]?.minP, undefined)

    const cached: Array<CreateMessageRequest['sampling']> = []
    await openCustomChatWithFallback({
      config,
      body: { ...baseBody, model: 'custom-deepseek', sampling },
      signal,
      deepSeek: false,
      openAttempt: async (requestBody) => {
        cached.push(requestBody.sampling)
        return new Response('ok', { status: 200 })
      },
    })
    assert.equal(cached[0]?.topK, undefined)
    assert.equal(cached[0]?.minP, undefined)
    assert.equal(cached[0]?.temperature, 0.7)
  })

  it('does not drop sampling fields for value-bound errors', async () => {
    clearUnsupportedSamplingCache()
    const signal = new AbortController().signal
    let attempts = 0
    await assert.rejects(
      () =>
        openCustomChatWithFallback({
          config: {
            endpoint: 'https://proxy.example/v1/chat/completions',
            format: 'chat',
          },
          body: {
            ...baseBody,
            model: 'bound-check',
            thinking: { type: 'disabled' },
            sampling: { topK: 40 },
          },
          signal,
          deepSeek: false,
          openAttempt: async () => {
            attempts += 1
            throw new ApiError('http', 'Invalid value for top_k: must be between 0 and 100', 400)
          },
        }),
      (error: unknown) => error instanceof ApiError && error.status === 400
    )
    assert.equal(attempts, 1)
  })

  it('merges session sampling with per-key timestamps', () => {
    const base: Session = {
      id: 's1',
      title: '',
      createdAt: 1000,
      updatedAt: 1000,
      messages: [],
      rootMessageId: null,
    }
    const local: Session = {
      ...base,
      sampling: { temperature: 0.7 },
      sessionSettingsUpdatedAt: { sampling: 2000 },
    }
    const incoming: Session = {
      ...base,
      sampling: { temperature: 0.3, topP: 0.9 },
      sessionSettingsUpdatedAt: { sampling: 1500 },
    }
    const merged = mergeSessions(local, incoming)
    assert.deepEqual(merged.session.sampling, { temperature: 0.7 })
    assert.equal(merged.session.sessionSettingsUpdatedAt?.sampling, 2000)
  })
})
