import { kv } from '@vercel/kv'
import { START_DATE } from '~/constants'
import { formatDate, getRandomDate } from '~/utils/date'
import type { ImageInfoFull } from '~/types'

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400'
  })

  const randomData = await getRandomImageInfo()

  return randomData
})

async function getRandomImageInfo(): Promise<ImageInfoFull> {
  const currentDate = formatDate(new Date(), 'YYYY-MM-DD')
  const randomDate = getRandomDate(START_DATE, currentDate)

  const randomData = (await kv.get(randomDate)) as ImageInfoFull

  if (!randomData.urlLink)
    return getRandomImageInfo()

  return randomData
}
