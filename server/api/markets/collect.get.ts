import process from 'node:process'
import { kv } from '@vercel/kv'
import { getCurrentBeijingDate } from '~/server/utils/beijing-date'
import { collectMissingMarkets } from '~/server/utils/market-fetch'

/** 采集任务单飞锁：多个定时 / 触发点同时调用时只放行一个 */
const LOCK_TTL_SECONDS = 60

/**
 * 内部端点：采集某日所有尚缺失的市场壁纸。
 *
 * - 密钥保护：请求头 `x-cron-secret` 须等于环境变量 CRON_SECRET；
 *   本地开发（无 CRON_SECRET 配置）直接放行，方便手动调试；
 * - date 查询参数缺省为当天；
 * - 不走任何缓存（routeRules 中已显式 cache:false）。
 */
export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (secret && getHeader(event, 'x-cron-secret') !== secret) {
    throw createError({
      statusCode: 401,
      statusMessage: '采集端点密钥无效',
    })
  }

  const rawDate = getQuery(event).date
  // 缺省以权威「当前北京日期」为准，不使用服务器（UTC）时钟
  const dateKey = typeof rawDate === 'string' && isValidDateKey(rawDate)
    ? rawDate
    : getCurrentBeijingDate()

  const lockKey = `lock:markets:${dateKey}`
  const acquired = await kv.set(lockKey, '1', { nx: true, ex: LOCK_TTL_SECONDS })
  if (!acquired) {
    return { date: dateKey, busy: true, saved: [], failed: [], skipped: 0 }
  }

  try {
    const result = await collectMissingMarkets(dateKey)
    return { date: dateKey, busy: false, ...result }
  }
  finally {
    await kv.del(lockKey)
  }
})
