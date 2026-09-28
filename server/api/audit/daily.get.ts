import process from 'node:process'
import { MARKETS } from '~/constants'
import { getCurrentBeijingDate, shiftBeijingDateKey } from '~/server/utils/beijing-date'
import { collectMissingMarkets, fetchCnImageForDate } from '~/server/utils/market-fetch'
import { getAvailableMarkets } from '~/server/utils/market-store'
import { saveWallImage, wallImageExists } from '~/server/utils/wall-store'

/** 默认巡检近 N 天：覆盖 Bing 官方接口可回溯窗口（8 天） */
const DEFAULT_DAYS = 8
/** 巡检天数上限，防止误传拖垮函数 */
const MAX_DAYS = 31

/** 单个北京日期的审计结果 */
interface DayAudit {
  date: string
  /** 审计前 CN 主图是否缺失 */
  cnMissing: boolean
  /** CN 自愈结果：saved 已补 / unavailable 源站窗口内无图 / ok 原本就有 */
  cn: 'ok' | 'saved' | 'unavailable'
  /** 审计后仍缺失的海外市场代码 */
  missingMarkets: string[]
}

/**
 * 内部端点：每日数据完整性审计 + 自愈。
 *
 * - 密钥保护：请求头 `x-cron-secret` 须等于环境变量 CRON_SECRET；
 *   本地开发（无 CRON_SECRET）直接放行，方便手动调试；
 * - 巡检近 `days`（默认 8，最大 31）个北京日期：
 *   1. CN 主图缺失时，按 fullstartdate 窗口回源补存（自愈）；
 *   2. 海外市场缺失时，复用 collectMissingMarkets 补采；
 * - 当天若某市场尚未到换图时刻（如 US 北京时间下午才换），属正常缺口，
 *   计入 missingMarkets 由下一轮审计 / 采集任务收口，不视为错误；
 * - 不走任何缓存（routeRules 中已显式 cache:false）。
 */
export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (secret && getHeader(event, 'x-cron-secret') !== secret) {
    throw createError({ statusCode: 401, statusMessage: '审计端点密钥无效' })
  }

  const days = resolveDays(getQuery(event).days)
  const today = getCurrentBeijingDate()

  const results: DayAudit[] = []

  // 从今天向前逐日巡检（今天排最前）
  for (let offset = 0; offset < days; offset++) {
    const dateKey = shiftBeijingDateKey(today, -offset)
    if (!dateKey)
      continue
    results.push(await auditDay(dateKey))
  }

  // 汇总：自愈后仍存在 CN 缺口或市场缺口的日期
  const cnGaps = results.filter(r => r.cn === 'unavailable')
  const marketGaps = results.filter(r => r.missingMarkets.length > 0)
  const healedCn = results.filter(r => r.cn === 'saved').length

  return {
    date: today,
    days,
    healedCn,
    cnGapDates: cnGaps.map(r => r.date),
    marketGapDates: marketGaps.map(r => ({ date: r.date, missing: r.missingMarkets })),
    healthy: cnGaps.length === 0 && marketGaps.length === 0,
    results,
  }
})

/**
 * 审计单个北京日期：CN 缺失则自愈，再补采缺失的海外市场。
 */
async function auditDay(dateKey: string): Promise<DayAudit> {
  const cnMissing = !(await wallImageExists(dateKey))
  let cn: DayAudit['cn'] = 'ok'

  if (cnMissing) {
    const data = await fetchCnImageForDate(dateKey)
    if (data?.urlLink) {
      await saveWallImage(dateKey, data)
      cn = 'saved'
    }
    else {
      cn = 'unavailable'
    }
  }

  // 补采缺失的海外市场（幂等；未换图的市场仍会留在缺失列表）
  await collectMissingMarkets(dateKey)
  const available = await getAvailableMarkets(dateKey)
  const missingMarkets = MARKETS.map(m => m.code).filter(code => !available.includes(code))

  return { date: dateKey, cnMissing, cn, missingMarkets }
}

/**
 * 解析并收敛巡检天数参数。
 */
function resolveDays(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0)
    return DEFAULT_DAYS
  return Math.min(n, MAX_DAYS)
}
