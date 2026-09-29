import type { MarketConfig } from '~/constants'
import type { ImageInfo, ImageInfoFull } from '~/types'
import { BING_DOMAIN, MARKETS } from '~/constants'
import { isInBeijingDateWindow } from '~/server/utils/beijing-date'
import { getAvailableMarkets, saveMarketWallImage } from '~/server/utils/market-store'
import { generateBingFull } from '~/utils/bing-url'

/** 单市场回源超时：5 个市场并行，单个慢不拖累整体 */
const FETCH_TIMEOUT_MS = 8000
/** 单页张数：Bing 接口单页最多返回 8 张 */
const FETCH_BATCH_SIZE = 8
/** 回源翻页数：两页共近 16 个位次，覆盖 8 个北京日窗口并兜住市场换图错位 */
const FETCH_PAGE_COUNT = 2
/** 按需补取的最大回溯天数：超过该窗口 Bing 接口不再返回，只能走第三方归档 */
const MAX_ON_DEMAND_DAYS = 8

/** 构造某市场的 Bing HPImageArchive 地址；idx 向回回溯第几天，n 为返回张数 */
export function buildMarketApiUrl(cfg: MarketConfig, idx = 0, n = 1): string {
  return `${cfg.domain}/HPImageArchive.aspx?format=js&idx=${idx}&n=${n}&mkt=${cfg.mkt}`
}

/**
 * 回源某市场在指定站点日期（北京日期）的壁纸。
 *
 * - 分 FETCH_PAGE_COUNT 页拉取（idx=0、8，…），共覆盖近 16 个位次：
 *   北京日窗口以 UTC 00:00 为中心，早换图市场（JP D-1 15:00）的位次会再往前
 *   偏一位，单页 8 张在第 8 个北京日恰好漏掉 JP，两页即可稳定兜住；
 * - 在返回中找到 fullstartdate 落入目标北京日窗口的那张；晚换图的市场
 *   （US，约北京 15:00）未换图时窗口内无图，返回 null 交由后续定时任务补采；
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
    const pages = await Promise.all(
      Array.from({ length: FETCH_PAGE_COUNT }, (_, p) =>
        $fetch<ImageInfo>(
          buildMarketApiUrl(cfg, p * FETCH_BATCH_SIZE, FETCH_BATCH_SIZE),
          {
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            retry: 1,
          },
        )),
    )
    // 接口按时间倒序返回；逐页取第一张落入目标北京日窗口的图
    for (const dayInfo of pages) {
      const target = dayInfo.images?.find(img => isInBeijingDateWindow(img.fullstartdate, dateKey))
      if (target?.url)
        return generateBingFull(target, dateKey, cfg.domain)
    }
    return null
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

/** 构造 CN 主市场某页的地址（idx 向回回溯，倒序） */
function buildCnBatchApiUrl(idx: number, n: number): string {
  return `https://cn.bing.com/HPImageArchive.aspx?format=js&idx=${idx}&n=${n}&mkt=zh-CN`
}

/**
 * 回源 CN 主市场在指定北京日期的壁纸（与海外市场同一套窗口匹配、同样翻两页）。
 * 供每日审计对缺失的 CN 日期做自愈；任何异常归一为 null，不抛出。
 */
export async function fetchCnImageForDate(dateKey: string): Promise<ImageInfoFull | null> {
  try {
    const pages = await Promise.all(
      Array.from({ length: FETCH_PAGE_COUNT }, (_, p) =>
        $fetch<ImageInfo>(
          buildCnBatchApiUrl(p * FETCH_BATCH_SIZE, FETCH_BATCH_SIZE),
          {
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            retry: 1,
          },
        )),
    )
    for (const dayInfo of pages) {
      const target = dayInfo.images?.find(img => isInBeijingDateWindow(img.fullstartdate, dateKey))
      if (target?.url)
        return generateBingFull(target, dateKey, BING_DOMAIN)
    }
    return null
  }
  catch {
    return null
  }
}

/**
 * 采集某日所有尚缺失的市场壁纸（并行）。
 *
 * 仅请求市场索引中没有的市场，全部已齐时只有一次 SMEMBERS，天然幂等，
 * 可被定时任务安全重复调用；某市场尚未换图时计入 failed，等待下次调用补采。
 *
 * @param dateKey 北京日期键
 * @param onlyCodes 可选，只采集该名单内的市场（如审计时排除尚未到换图时刻的市场）；
 *                  不传表示全部 5 个海外市场
 */
export async function collectMissingMarkets(
  dateKey: string,
  onlyCodes?: string[],
): Promise<{ saved: string[], failed: string[], skipped: number }> {
  const available = await getAvailableMarkets(dateKey)
  const candidates = onlyCodes
    ? MARKETS.filter(m => onlyCodes.includes(m.code))
    : MARKETS
  const missing = candidates.filter(m => !available.includes(m.code))

  if (missing.length === 0)
    return { saved: [], failed: [], skipped: candidates.length }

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
    skipped: candidates.length - missing.length,
  }
}
