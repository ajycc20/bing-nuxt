import process from 'node:process'
import { MARKETS } from '~/constants'
import { getCurrentBeijingDate, getCurrentBeijingHour, shiftBeijingDateKey } from '~/server/utils/beijing-date'
import { collectMissingMarkets, fetchCnImageForDate } from '~/server/utils/market-fetch'
import { getAvailableMarkets } from '~/server/utils/market-store'
import { saveWallImage, wallImageExists } from '~/server/utils/wall-store'

/** 默认巡检近 N 天：覆盖 Bing 官方接口可回溯窗口（8 天） */
const DEFAULT_DAYS = 8
/** 巡检天数上限，防止误传拖垮函数 */
const MAX_DAYS = 31
/**
 * 「今天」市场就绪宽限（小时）。
 *
 * GitHub Actions 的 schedule 为 best-effort，夜间轮次常延迟数小时执行；
 * 若恰好在某市场换图点后不久落地，源站新图与采集任务可能尚未收口，
 * 此时把缺失误判为真实缺口会导致每天稳定标红。故换图点后再留一段缓冲：
 * 缓冲内的市场仍计入 pendingMarkets（不算失败），由更晚一轮审计收口。
 * 历史日期不受影响，仍要求 6 市场齐全。
 */
const DUE_GRACE_HOURS = 3

/** 单个北京日期的审计结果 */
interface DayAudit {
  date: string
  /** 审计前 CN 主图是否缺失 */
  cnMissing: boolean
  /** CN 自愈结果：saved 已补 / unavailable 源站窗口内无图 / ok 原本就有 */
  cn: 'ok' | 'saved' | 'unavailable'
  /** 审计后仍缺失、且已到换图时刻的海外市场代码（真实缺口） */
  missingMarkets: string[]
  /** 尚未到换图时刻的海外市场代码（正常缺口，不计入 healthy） */
  pendingMarkets: string[]
}

/**
 * 内部端点：每日数据完整性审计 + 自愈。
 *
 * - 密钥保护：请求头 `x-cron-secret` 须等于环境变量 CRON_SECRET；
 *   本地开发（无 CRON_SECRET）直接放行，方便手动调试；
 * - 巡检近 `days`（默认 8，最大 31）个北京日期：
 *   1. CN 主图缺失时，按 fullstartdate 窗口回源补存（自愈）；
 *   2. 已到换图时刻却仍缺失的海外市场，复用 collectMissingMarkets 补采；
 * - 「北京日 D」各市场应就绪的北京钟点：JP 0 点（实际 D-1 23 点已换）、
 *   CN 0 点、DE/FR 6 点、GB 7 点、US 15 点：
 *   - 历史日期：6 个市场全部应已就绪，缺了就是真实缺口；
 *   - 今天：只要求已越过「换图时刻 + DUE_GRACE_HOURS」宽限的市场，
 *     未到边界（含换图点后缓冲内）的列入 pendingMarkets，不算失败，
 *     由更晚一轮的审计 / 采集收口；宽限用于吸收 Actions schedule 延迟；
 * - 不走任何缓存（routeRules 中已显式 cache:false）。
 */
export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (secret && getHeader(event, 'x-cron-secret') !== secret)
    throw createError({ statusCode: 401, statusMessage: '审计端点密钥无效' })

  const days = resolveDays(getQuery(event).days)
  const today = getCurrentBeijingDate()
  const currentHour = getCurrentBeijingHour()

  const results: DayAudit[] = []

  // 从今天向前逐日巡检（今天排最前）
  for (let offset = 0; offset < days; offset++) {
    const dateKey = shiftBeijingDateKey(today, -offset)
    if (!dateKey)
      continue
    results.push(await auditDay(dateKey, offset === 0, currentHour))
  }

  // 汇总：自愈后仍存在 CN 缺口，或「已到换图时刻仍缺失」的市场缺口
  const cnGaps = results.filter(r => r.cn === 'unavailable')
  const marketGaps = results.filter(r => r.missingMarkets.length > 0)
  const pendingGaps = results.filter(r => r.pendingMarkets.length > 0)
  const healedCn = results.filter(r => r.cn === 'saved').length

  return {
    date: today,
    beijingHour: currentHour,
    days,
    healedCn,
    cnGapDates: cnGaps.map(r => r.date),
    marketGapDates: marketGaps.map(r => ({ date: r.date, missing: r.missingMarkets })),
    pendingMarketDates: pendingGaps.map(r => ({ date: r.date, pending: r.pendingMarkets })),
    healthy: cnGaps.length === 0 && marketGaps.length === 0,
    results,
  }
})

/**
 * 审计单个北京日期：CN 缺失则自愈，再补采「已到换图时刻仍缺失」的海外市场。
 *
 * @param dateKey 北京日期键
 * @param isToday 是否为今天；今天需按当前北京钟点过滤尚未换图的市场
 * @param currentHour 当前北京钟点（仅 isToday 时使用）
 */
async function auditDay(dateKey: string, isToday: boolean, currentHour: number): Promise<DayAudit> {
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

  // 按是否已过「换图时刻 + 宽限」，把海外市场分成「应就绪」和「未到点」两组。
  // 历史日期所有市场都应已就绪；今天只要求已越过宽限边界的市场，
  // 其余（含换图点后缓冲内、尚未收口的）一律计入 pendingMarkets。
  const dueMarkets = MARKETS.filter(m =>
    !isToday || m.switchHourBeijing + DUE_GRACE_HOURS <= currentHour)
  const pendingMarkets = isToday
    ? MARKETS.filter(m => m.switchHourBeijing + DUE_GRACE_HOURS > currentHour).map(m => m.code)
    : []

  // 补采应就绪却缺失的市场（幂等；源站异常时仍会留在缺失列表，下一轮再兜）
  await collectMissingMarkets(dateKey, dueMarkets.map(m => m.code))
  const available = await getAvailableMarkets(dateKey)
  const missingMarkets = dueMarkets.map(m => m.code).filter(code => !available.includes(code))

  return { date: dateKey, cnMissing, cn, missingMarkets, pendingMarkets }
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
