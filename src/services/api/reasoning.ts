import type { ReasoningEffort } from '../../elsewhere/models/types.js'

/** 官方 DeepSeek 接口只接受 low/high/max 三档。 */
export type OfficialReasoningEffort = 'low' | 'high' | 'max'

/**
 * 把界面上的三档思考强度映射到官方接口：
 * 低 → low，中 → high（官方把 medium 也映射为 high），高 → max。
 * auto 不传参数，使用服务端默认值。
 */
export const officialReasoningEffort = (
  effort?: ReasoningEffort
): OfficialReasoningEffort | undefined => {
  switch (effort) {
    case 'low':
      return 'low'
    case 'medium':
      return 'high'
    case 'high':
      return 'max'
    default:
      return undefined
  }
}
