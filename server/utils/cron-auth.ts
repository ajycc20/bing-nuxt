import type { H3Event } from 'h3'
import process from 'node:process'

/**
 * 内部定时端点（/api/audit/daily、/api/markets/collect）的访问校验。
 *
 * - 已配置 CRON_SECRET：请求头 `x-cron-secret` 必须与之一致；
 * - 未配置时只允许非生产环境放行（本地调试），生产环境直接拒绝，
 *   避免仓库公开后端点被任意调用。
 */
export function assertCronAuthorized(event: H3Event): void {
  const secret = process.env.CRON_SECRET
  const provided = getHeader(event, 'x-cron-secret')

  if (!secret) {
    if (process.env.NODE_ENV === 'production')
      throw createError({ statusCode: 503, statusMessage: '服务端未配置 CRON_SECRET' })
    return
  }

  if (provided !== secret)
    throw createError({ statusCode: 401, statusMessage: '端点密钥无效' })
}
