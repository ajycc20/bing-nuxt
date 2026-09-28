import type { MarketConfig } from '~/constants'
import type { ImageInfo, ImageInfoFull } from '~/types'
import { MARKETS } from '~/constants'
import { getAvailableMarkets, saveMarketWallImage } from '~/server/utils/market-store'
import { generateBingFull } from '~/utils/bing-url'

/** 单市场回源超时：5 个市场并行，单个慢不拖累整体 */
const FETCH_TIMEOUT_MS = 8000
/** 一次拉取近 N 张图，覆盖完整的可回溯窗口（idx 0~7 共 8 张） */
const FETCH_BATCH_SIZE = 8
/** 按需补取的最大回溯天数：超过该窗口 Bing 接口不再返回，只能走第三方归档 */
const MAX_ON_DEMAND_DAYS = 8

/** 构造某市场的 Bing HPImageArchive 地址；idx 向回回溯第几天，n 为返回张数 */
export function buildMarketApiUrl(cfg: MarketConfig, idx = 0, n = 1): string {
  return `${cfg.domain}/HPImageArchive.aspx?format=js&idx=${idx}&n=${n}&mkt=${cfg.mkt}`
}

/**
 * 把 Bing 的紧凑时间串（yyyyMMddHHmm，UTC）解析为毫秒时间戳；非法返回 NaN。
 */
function parseBingFullStart(fullstartdate?: string): number {
  if (!fullstartdate || fullstartdate.length !== 12)
    return Number.NaN
  const y = +fullstartdate.slice(0, 4)
  const mo = +fullstartdate.slice(4, 6)
  const d = +fullstartdate.slice(6, 8)
  const h = +fullstartdate.slice(8, 10)
  const mi = +fullstartdate.slice(10, 12)
  if ([y, mo, d, h, mi].some(Number.isNaN))
    return Number.NaN
  return Date.UTC(y, mo - 1, d, h, mi)
}

/**
 * 判断图片的 fullstartdate（UTC）是否落在某站点日期键对应的「北京日」窗口内。
 *
 * 站点日期键 D 表示北京日期 D。全球各市场换图时刻各不相同（均约为当地 0 点）：
 * - JP：D-1 15:00 UTC；CN：D-1 16:00 UTC
 * - DE/FR/GB：D-1 22~23:00 UTC；US：D 07:00 UTC
 *
 * 这些时刻都位于北京日窗口 [D-1 12:00, D 12:00) UTC 之内（两侧各留数小时余量），
 * 而相邻日期的图片落在窗口外。用 fullstartdate + 统一窗口匹配，可同时兼容所有
 * 市场，且无需为每个市场硬编码换图时间。
 */
function isInBeijingDateWindow(fullstartdate: string | undefined, dateKey: string): boolean {
  const dayStart = Date.parse(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(dayStart))
    return false
  const ms = parseBingFullStart(fullstartdate)
  if (Number.isNaN(ms))
    return false
  // 目标窗口：以 D 00:00 UTC 为中心前后各 12 小时，即 [D-1 12:00, D 12:00) UTC。
  // 既兜住最早换图的 JP（D-1 15:00）和最晚的 US（D 07:00），又能排除相邻日：
  // 前一天的 US 在 D-1 07:00、后一天的 JP 在 D 15:00，均落在窗口外。
  const windowStart = dayStart - 12 * 3_600_000
  const windowEnd = dayStart + 12 * 3_600_000
  return ms >= windowStart && ms < windowEnd
}

/**
 * 回源某市场在指定站点日期（北京日期）的壁纸。
 *
 * - 一次拉取近 FETCH_BATCH_SIZE 张图，在其中找到 fullstartdate 落入目标北京日
 *   窗口的那张；早换图的市场（JP/CN/欧洲）在北京时间凌晨即可采到，晚换图的
 *   市场（US，约北京 15:00）未换图时窗口内无图，返回 null 交由后续定时任务补采；
 * - 返回数据的绝对地址按该市场域名（海外为 www.bing.com）构造；
 * - 任何网络 / 数据异常都归一为 null，由调用方决定兜底策略，不抛出。
 *
 * 说明：mkt 参数主要决定版权文案语言，全球多数日期是同一张图；少数日期存在
 * 地区专属图。Bing 在部分出口（中国 IP / HK 出口）会按地理强制返回 zh-CN 轨道，
 * 忽略 mkt，生产环境（Vercel 海外机房）通常不受此影响。
 */
export async function fetchMarketImage(
  cfg: MarketConfig,
  dateKey: string,
): Promise<ImageInfoFull | null> {
  try {
    const dayInfo = await $fetch<ImageInfo>(
      buildMarketApiUrl(cfg, 0, FETCH_BATCH_SIZE),
      {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        retry: 1,
      },
    )
    // 接口按时间倒序返回；取第一张落入目标北京日窗口的图
    const target = dayInfo.images?.find(img => isInBeijingDateWindow(img.fullstartdate, dateKey))
    if (!target?.url)
      return null

    return generateBingFull(target, dateKey, cfg.domain)
  }
  catch {
    return null
  }
}

/**
 * 按需补取某日某市场（供详情接口在数据缺失时调用）。
 *
 * - 仅支持近 MAX_ON_DEMAND_DAYS 天：Bing 官方接口的可回溯上限；
 * - 更早日期由离线回填（第三方归档）覆盖，此处不再尝试。
 */
export async function fetchMarketOnDemand(
  dateKey: string,
  market: string,
): Promise<ImageInfoFull | null> {
  const cfg = MARKETS.find(m => m.code === market)
  if (!cfg)
    return null

  const targetMs = Date.parse(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(targetMs))
    return null
  const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)
  const ageDays = Math.round((todayMs - targetMs) / 86_400_000)
  if (ageDays < 0 || ageDays > MAX_ON_DEMAND_DAYS)
    return null

  return fetchMarketImage(cfg, dateKey)
}

/**
 * 采集某日所有尚缺失的市场壁纸（并行）。
 *
 * 仅请求市场索引中没有的市场，全部已齐时只有一次 SMEMBERS，天然幂等，
 * 可被定时任务安全重复调用；某市场尚未换图时计入 failed，等待下次调用补采。
 */
export async function collectMissingMarkets(
  dateKey: string,
): Promise<{ saved: string[], failed: string[], skipped: number }> {
  const available = await getAvailableMarkets(dateKey)
  const missing = MARKETS.filter(m => !available.includes(m.code))

  if (missing.length === 0) {
    return { saved: [], failed: [], skipped: MARKETS.length }
  }

  const settled = await Promise.all(
    missing.map(async (cfg) => {
      const data = await fetchMarketImage(cfg, dateKey)
      if (!data?.urlLink)
        return { code: cfg.code, ok: false as const }
      await saveMarketWallImage(dateKey, cfg.code, data)
      return { code: cfg.code, ok: true as const }
    }),
  )

  return {
    saved: settled.filter(r => r.ok).map(r => r.code),
    failed: settled.filter(r => !r.ok).map(r => r.code),
    skipped: MARKETS.length - missing.length,
  }
}
