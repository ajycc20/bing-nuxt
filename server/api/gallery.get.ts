import { kv } from '@vercel/kv'
import type { ImageInfoFull } from '~/types'

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400',
  })

  const query = getQuery(event)
  const year = parseYear(query.year)
  const month = parseMonth(query.month)

  // 生成目标范围（指定月或整年）内的所有日期键
  const dates = buildDateKeys(year, month)

  // 一次 MGET 取回，整月/整年均只产生 1 条 Redis 命令
  const rows = (await kv.mget<ImageInfoFull[]>(...dates)).filter(
    (item): item is ImageInfoFull => Boolean(item?.urlLink),
  )

  return rows
})

function buildDateKeys(year: number, month: number): string[] {
  const keys: string[] = []

  if (month > 0) {
    const total = daysInMonth(year, month)
    for (let day = 1; day <= total; day++) {
      keys.push(formatKey(year, month, day))
    }
    return keys
  }

  for (let m = 1; m <= 12; m++) {
    const total = daysInMonth(year, m)
    for (let day = 1; day <= total; day++) {
      keys.push(formatKey(year, m, day))
    }
  }
  return keys
}

function formatKey(year: number, month: number, day: number): string {
  const mm = `${month}`.padStart(2, '0')
  const dd = `${day}`.padStart(2, '0')
  return `${year}-${mm}-${dd}`
}
