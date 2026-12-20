import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  customMessagesRequest,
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

const sampling = { temperature: 0.7, topP: 0.9 }

describe('Sampling parameters', () => {
  it('normalizes and merges global and session sampling values', () => {
    assert.deepEqual(normalizeSampling({ temperature: 9, topP: -1 }), {
      temperature: 2,
      topP: 0,
    })
    assert.deepEqual(normalizeSampling({ temperature: '0.5', topP: Number.NaN }), {})
    assert.deepEqual(mergeSampling({ topP: 0.5 }, { temperature: 0.7, topP: 0.9 }), {
      temperature: 0.7,
      topP: 0.5,
    })
  })

  it('serializes Anthropic Messages sampling only when thinking is disabled', () => {
    const customDisabled = customMessagesRequest({
      ...baseBody,
      thinking: { type: 'disabled' },
      sampling,
    }) as Record<string, unknown>
    assert.equal(customDisabled.temperature, 0.7)
    assert.equal(customDisabled.top_p, 0.9)

    const customEnabled = customMessagesRequest({
      ...baseBody,
      thinking: { type: 'enabled' },
      sampling,
    }) as Record<string, unknown>
    assert.equal('temperature' in customEnabled, false)
    assert.equal('top_p' in customEnabled, false)

    const officialDisabled = JSON.parse(
      serializeOfficialAnthropicBody({
        ...baseBody,
        thinking: { type: 'disabled' },
        sampling,
      })
    ) as Record<string, unknown>
    assert.equal(officialDisabled.temperature, 0.7)
    assert.equal(officialDisabled.top_p, 0.9)

    const officialEnabled = JSON.parse(
      serializeOfficialAnthropicBody({ ...baseBody, thinking: { type: 'enabled' }, sampling })
    ) as Record<string, unknown>
    assert.equal('temperature' in officialEnabled, false)
    assert.equal('top_p' in officialEnabled, false)
  })

  it('serializes OpenAI sampling for custom endpoints and omits it for official thinking', () => {
    const customChat = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      false
    ) as Record<string, unknown>
    assert.equal(customChat.temperature, 0.7)
    assert.equal(customChat.top_p, 0.9)

    const customResponses = openAIRequest(
      'responses',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      false
    ) as Record<string, unknown>
    assert.equal(customResponses.temperature, 0.7)
    assert.equal(customResponses.top_p, 0.9)

    const officialChatEnabled = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal('temperature' in officialChatEnabled, false)
    assert.equal('top_p' in officialChatEnabled, false)

    const officialChatDisabled = openAIRequest(
      'chat',
      { ...baseBody, thinking: { type: 'disabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal(officialChatDisabled.temperature, 0.7)
    assert.equal(officialChatDisabled.top_p, 0.9)

    const officialResponsesEnabled = openAIRequest(
      'responses',
      { ...baseBody, thinking: { type: 'enabled' }, sampling },
      true
    ) as Record<string, unknown>
    assert.equal('temperature' in officialResponsesEnabled, false)
    assert.equal('top_p' in officialResponsesEnabled, false)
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
