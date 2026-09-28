import type { H3Event } from 'h3'
import type { ImageInfo, ImageInfoFull } from '~/types'
import process from 'node:process'
import { kv } from '@vercel/kv'
import { BING_API } from '~/constants'
import { beijingKeyFromFullStart, getCurrentBeijingDate } from '~/server/utils/beijing-date'
import { findDateKeyByFullStart, getWallImageByDateKey, saveWallImage } from '~/server/utils/wall-store'
import { generateBingFull } from '~/utils/bing-url'

/** 拉取 Bing 接口的超时时间 */
const FETCH_TIMEOUT_MS = 8000
/** 冷启动并发锁的存活时间，防止多个实例同时回源 */
const LOCK_TTL_SECONDS = 20

/** 已就绪数据的 CDN 缓存：4 小时 + 30 分钟过期兜底 */
const HEADERS_READY = {
  'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
  'Vercel-CDN-Cache-Control': 's-maxage=14400',
}
/** 换图前「当前仍是昨日图」的短缓存：5 分钟，避免旧图被长缓存住 */
const HEADERS_PENDING = {
  'Cache-Control': 's-maxage=300, stale-while-revalidate=60',
  'Vercel-CDN-Cache-Control': 's-maxage=300',
}

/** fetchCurrentImage 的返回：今日新图，或换图前回退的昨日图 */
interface CurrentImageResult {
  data: ImageInfoFull
  /** true 表示源站尚未换图，data 为回退的昨日数据，应短缓存且不写今日键 */
  pending: boolean
}

export default defineEventHandler(async (event) => {
  // 以「当前北京日期」为今日键，不再使用服务器（UTC）时钟的本地日期，
  // 规避北京 00:00 换图时服务器仍停在前一天的 8 小时错位窗口。
  const currentDate = getCurrentBeijingDate()

  const cachedToday = await getWallImageByDateKey(currentDate)
  if (cachedToday) {
    setResponseHeaders(event, HEADERS_READY)
    triggerMarketCollection(event, currentDate)
    return cachedToday
  }

  const lockKey = `lock:bing:${currentDate}`
  const acquired = await kv.set(lockKey, '1', { nx: true, ex: LOCK_TTL_SECONDS })

  if (!acquired) {
    await delay(300)
    const pending = await getWallImageByDateKey(currentDate)
    if (pending) {
      setResponseHeaders(event, HEADERS_READY)
      return pending
    }
    throw createError({ statusCode: 503, statusMessage: '今日壁纸正在生成中，请稍后重试' })
  }

  try {
    const { data: imageInfoFull, pending } = await fetchCurrentImage(event, currentDate)
    if (pending) {
      // 源站尚未换图：直接返回回退的昨日数据（已短缓存），不写今日键，等下轮定时任务
      return imageInfoFull
    }

    // 用 Bing 权威 fullstartdate 反查，确认这张图是否已在任意日期键下入库。
    // 相比旧逻辑只比昨日键，即使昨日键缺失也能正确识别重复，
    // 同时可发现历史遗留的误存（图被存到了错误日期键）。
    const existedKey = await findDateKeyByFullStart(imageInfoFull.fullstartdate)
    if (existedKey === currentDate) {
      // 并发等极端情况下已被其他实例写入，直接返回
      setResponseHeaders(event, HEADERS_READY)
      triggerMarketCollection(event, currentDate)
      return imageInfoFull
    }
    if (existedKey) {
      // 这张图已存在于其他日期键（理论上是旧代码误存的遗留）：
      // 不覆盖旧键，按权威键补写一份，并留日志供审计核对。
      console.warn(`[bing] fullstartdate ${imageInfoFull.fullstartdate} 已存在于 ${existedKey}，按权威键 ${currentDate} 补存`)
    }

    // 首次按权威北京日期键写入（或对遗留误存做权威键补存）
    await saveWallImage(currentDate, imageInfoFull)
    setResponseHeaders(event, HEADERS_READY)
    triggerMarketCollection(event, currentDate)
    return imageInfoFull
  }
  finally {
    await kv.del(lockKey)
  }
})

/**
 * 拉取当前 Bing 首页图，并校验它是否已换到「今日（北京日）」。
 *
 * - 北京 00:00（UTC D-1 16:00）之前 Bing 返回的还是昨日图，此时今日壁纸
 *   在源站尚不存在；回退到已入库的昨日数据并短缓存，待定时任务下轮再采；
 * - 校验以 Bing 权威 fullstartdate 推导的北京日期为准，不依赖服务器时钟。
 */
async function fetchCurrentImage(event: H3Event, currentDate: string): Promise<CurrentImageResult> {
  let dayInfo: ImageInfo
  try {
    dayInfo = await $fetch<ImageInfo>(BING_API, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      retry: 1,
    })
  }
  catch (error) {
    throw createError({ statusCode: 502, statusMessage: '回源 Bing 获取今日壁纸失败，请稍后重试', cause: error })
  }

  const imageInfo = dayInfo.images?.[0]
  if (!imageInfo?.url)
    throw createError({ statusCode: 502, statusMessage: 'Bing 返回的数据中不包含今日壁纸' })

  // 以 fullstartdate 推导该图真正归属的北京日期键
  const imageBeijingKey = beijingKeyFromFullStart(imageInfo.fullstartdate)
  if (imageBeijingKey && imageBeijingKey < currentDate) {
    // 源站尚未换图：返回已入库的昨日数据（短缓存），不把旧图写到今日键
    const previous = await getWallImageByDateKey(imageBeijingKey)
    if (previous) {
      setResponseHeaders(event, HEADERS_PENDING)
      return { data: previous, pending: true }
    }
    throw createError({ statusCode: 503, statusMessage: '今日壁纸尚未发布，请稍后重试' })
  }

  // 以权威北京日期键构造完整数据，保证 imageKey 与实际图片严格对照
  return { data: generateBingFull(imageInfo, imageBeijingKey ?? currentDate), pending: false }
}

function triggerMarketCollection(event: H3Event, dateKey: string): void {
  const host = getHeader(event, 'x-forwarded-host')?.split(',')[0]?.trim()
    || getHeader(event, 'host')?.trim()
  if (!host)
    return
  // 显式带上北京日期，避免被触发方再用服务器时钟重新算键
  const url = `https://${host}/api/markets/collect?date=${dateKey}`
  void $fetch(url, {
    method: 'GET',
    headers: process.env.CRON_SECRET
      ? { 'x-cron-secret': process.env.CRON_SECRET }
      : undefined,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {})
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
