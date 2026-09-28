import type { MarketConfig } from '~/constants'
import type { ImageInfo, ImageInfoFull } from '~/types'
import { MARKETS } from '~/constants'
import { getAvailableMarkets, saveMarketWallImage } from '~/server/utils/market-store'
import { generateBingFull } from '~/utils/bing-url'

/** 单市场回源超时：5 个市场并行，单个慢不拖累整体 */
const FETCH_TIMEOUT_MS = 8000
/** Bing 官方接口可回溯天数（idx 0~7），超出只能走第三方归档 */
const MAX_LOOKBACK_DAYS = 7

/** 构造某市场的 Bing HPImageArchive 地址；idx 表示向回回溯第几天（0=今天） */
export function buildMarketApiUrl(cfg: MarketConfig, idx = 0): string {
  return `${cfg.domain}/HPImageArchive.aspx?format=js&idx=${idx}&n=1&mkt=${cfg.mkt}`
}

/**
 * 回源某市场在指定日期的壁纸。
 *
 * - 返回数据的 url 绝对地址按该市场域名（海外为 www.bing.com）构造；
 * - 用 Bing 自带的 startdate 校验「拿到的确实是目标日期的图」：该市场尚未
 *   换图时接口会返回前一天的图，直接判为失败而不是把旧图写到新日期键；
 * - 任何网络 / 数据异常都归一为 null，由调用方决定兜底策略，不抛出。
 */
export async function fetchMarketImage(
  cfg: MarketConfig,
  dateKey: string,
  idx = 0,
): Promise<ImageInfoFull | null> {
  try {
    const dayInfo = await $fetch<ImageInfo>(buildMarketApiUrl(cfg, idx), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      retry: 1,
    })
    const imageInfo = dayInfo.images?.[0]
    if (!imageInfo?.url)
      return null

    // Bing startdate 为 yyyyMMdd，与目标日期不符说明返回的是别的一天
    const compact = dateKey.replaceAll('-', '')
    if (imageInfo.startdate && imageInfo.startdate !== compact)
      return null

    return generateBingFull(imageInfo, dateKey, cfg.domain)
  }
  catch {
    return null
  }
}

/**
 * 按需补取某日某市场（供详情接口在数据缺失时调用）。
 *
 * - 仅支持近 MAX_LOOKBACK_DAYS 天：Bing 官方接口的可回溯上限；
 * - 更早日期由离线回填（第三方归档）覆盖，此处不再尝试。
 */
export async function fetchMarketOnDemand(
  dateKey: string,
  market: string,
): Promise<ImageInfoFull | null> {
  const cfg = MARKETS.find(m => m.code === market)
  if (!cfg)
    return null

  // 计算目标日期距今天的天数，换算为 Bing 的 idx
  const targetMs = Date.parse(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(targetMs))
    return null
  const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)
  const idx = Math.round((todayMs - targetMs) / 86_400_000)
  if (idx < 0 || idx > MAX_LOOKBACK_DAYS)
    return null

  return fetchMarketImage(cfg, dateKey, idx)
}

/**
 * 采集某日所有尚缺失的市场壁纸（并行）。
 *
 * 仅请求市场索引中没有的市场，全部已齐时只有一次 SMEMBERS，天然幂等，
 * 可被定时任务安全重复调用。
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
