/**
 * 关于页真实统计接口：/api/about-stats
 *
 * 读取构建期固化的 server assets 日期清单（server/data/dates.json），
 * 实时计算归档壁纸总数与年跨度。serverless 函数运行时无法枚举目录，
 * 故统计原始数据由 scripts/build-about-manifest.ts 在构建期生成。
 *
 * 结果在函数实例内做短缓存，避免同一实例重复读 storage；
 * CDN 层缓存 4 小时，每日新数据随清单重建自然反映到数字。
 */
import type { AboutStats } from '~/types'

interface StatsCache {
  value: AboutStats
  expireAt: number
}

let cache: StatsCache | null = null
const CACHE_TTL_MS = 5 * 60 * 1000

async function loadDateKeys(): Promise<string[]> {
  // unstorage 对 .json 默认按已解析对象返回；字符串形态时再手动 parse 兜底
  const data = await useStorage('assets:data').getItem<string[] | string>('dates.json')
  const keys = typeof data === 'string' ? JSON.parse(data) : data
  return Array.isArray(keys) ? keys.filter(k => typeof k === 'string') : []
}

function computeStats(dateKeys: string[]): AboutStats {
  const count = dateKeys.length
  if (count === 0) {
    return {
      count: 0,
      startDate: '',
      endDate: '',
      years: 0,
    }
  }

  const sorted = [...dateKeys].sort()
  const startDate = sorted[0] ?? ''
  const endDate = sorted[sorted.length - 1] ?? ''

  // 年跨度按完整日历年差计算（2020-03 至 2026-10 → 6 整年余，展示为 6+）
  const startYear = Number(startDate.slice(0, 4))
  const endYear = Number(endDate.slice(0, 4))
  const startMonthDay = Number(startDate.slice(5, 7) + startDate.slice(8, 10))
  const endMonthDay = Number(endDate.slice(5, 7) + endDate.slice(8, 10))
  let years = endYear - startYear
  if (endMonthDay < startMonthDay)
    years -= 1

  return {
    count,
    startDate,
    endDate,
    years,
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400',
  })

  const now = Date.now()
  if (cache && cache.expireAt > now)
    return cache.value

  const dateKeys = await loadDateKeys()
  const stats = computeStats(dateKeys)

  cache = {
    value: stats,
    expireAt: now + CACHE_TTL_MS,
  }
  return stats
})
