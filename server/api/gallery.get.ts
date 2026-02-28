import { kv } from '@vercel/kv'
import type { ImageInfoFull, ObjType } from '~/types'
import { formatDate } from '~/utils/date'

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400'
  })

  const query = getQuery(event) as unknown as ObjType
  const year = query.year as string
  const month = query.month as string

  // 生成指定年份和月份的所有日期
  const dates: string[] = []
  if (year && month) {
    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate()
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${month.padStart(2, '0')}-${day.toString().padStart(2, '0')}`
      dates.push(dateStr)
    }
  } else if (year) {
    // 如果只提供了年份，生成该年份的所有月份
    for (let month = 1; month <= 12; month++) {
      const daysInMonth = new Date(parseInt(year), month, 0).getDate()
      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
        dates.push(dateStr)
      }
    }
  }

  // 从KV中获取所有日期的壁纸数据
  const images: ImageInfoFull[] = []
  for (const date of dates) {
    const imageData = (await kv.get(date)) as ImageInfoFull
    if (imageData && imageData.urlLink) {
      images.push(imageData)
    }
  }

  return images
})
