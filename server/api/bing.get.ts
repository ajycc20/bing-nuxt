import type { H3Event } from 'h3'
import type { ImageInfo, ImageInfoFull } from '~/types'
import process from 'node:process'
import { kv } from '@vercel/kv'
import { BING_API } from '~/constants'
import { generateBingFull } from '~/utils/bing-url'
import { getTodayAndYesterdayDate } from '~/utils/date'

/** 拉取 Bing 接口的超时时间 */
const FETCH_TIMEOUT_MS = 8000
/** 冷启动并发锁的存活时间，防止多个实例同时回源 */
const LOCK_TTL_SECONDS = 20

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400',
  })

  const { currentDate, previousDate } = getTodayAndYesterdayDate('YYYY-MM-DD')
  const todayData = (await kv.get(currentDate)) as ImageInfoFull | null

  if (todayData?.urlLink) {
    // 今日 CN 已就绪：顺手触发一次多市场采集（发完即走，不影响响应）。
    // 采集端点本身幂等，市场齐全时只有一条索引命令，重复触发无副作用。
    triggerMarketCollection(event)
    return todayData
  }

  // 今日数据缺失：用短锁做 single-flight，避免并发冷启动打爆 Bing 与重复写入
  const lockKey = `lock:bing:${currentDate}`
  const acquired = await kv.set(lockKey, '1', { nx: true, ex: LOCK_TTL_SECONDS })

  if (!acquired) {
    // 其他实例正在回源，稍等后重读一次今日数据
    await delay(300)
    const pending = (await kv.get(currentDate)) as ImageInfoFull | null
    if (pending?.urlLink)
      return pending

    throw createError({
      statusCode: 503,
      statusMessage: '今日壁纸正在生成中，请稍后重试',
    })
  }

  try {
    const imageInfoFull = await fetchTodayImage(currentDate)

    // 数据与昨日一致则不写入，直到获取到新数据；
    // 写入统一收口到 saveWallImage，同步维护 ZSET/SET 索引
    const yesterDayData = (await kv.get(previousDate)) as ImageInfoFull | null
    if (imageInfoFull.urlLink !== yesterDayData?.urlLink) {
      await saveWallImage(currentDate, imageInfoFull)
      // CN 新图落库后异步采集 5 个海外市场
      triggerMarketCollection(event)
    }

    return imageInfoFull
  }
  finally {
    await kv.del(lockKey)
  }
})

/**
 * 发完即走地触发多市场采集。
 *
 * 请求的是站点自身的对外地址（而非 localhost），走一遍 CDN：响应快速返回，
 * 采集在独立的函数实例内执行。任何异常都吞掉——定时工作流与详情接口的
 * 按需补取会兜底，不允许它影响今日 CN 主链路。
 */
function triggerMarketCollection(event: H3Event): void {
  const host = getHeader(event, 'x-forwarded-host')?.split(',')[0]?.trim()
    || getHeader(event, 'host')?.trim()
  if (!host)
    return

  const url = `https://${host}/api/markets/collect`
  void $fetch(url, {
    method: 'GET',
    headers: process.env.CRON_SECRET
      ? { 'x-cron-secret': process.env.CRON_SECRET }
      : undefined,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {})
}

async function fetchTodayImage(currentDate: string): Promise<ImageInfoFull> {
  let dayInfo: ImageInfo
  try {
    dayInfo = await $fetch<ImageInfo>(BING_API, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      retry: 1,
    })
  }
  catch (error) {
    throw createError({
      statusCode: 502,
      statusMessage: '回源 Bing 获取今日壁纸失败，请稍后重试',
      cause: error,
    })
  }

  const imageInfo = dayInfo.images?.[0]
  if (!imageInfo?.url) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Bing 返回的数据中不包含今日壁纸',
    })
  }

  return generateBingFull(imageInfo, currentDate)
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
