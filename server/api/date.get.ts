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

  const dayTime = formatDate(new Date(query.day))
  const imageData = (await kv.get(dayTime)) as ImageInfoFull

  return imageData
})
