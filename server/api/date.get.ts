import type { ImageInfoFull } from '~/types'
import { kv } from '@vercel/kv'

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400',
  })

  const query = getQuery(event)
  const day = parseDateKey(query.day)

  const imageData = (await kv.get(day)) as ImageInfoFull | null

  if (!imageData?.urlLink) {
    throw createError({
      statusCode: 404,
      statusMessage: `未找到 ${day} 的壁纸数据`,
    })
  }

  return imageData
})
