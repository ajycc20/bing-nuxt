import kv from '@vercel/kv'
import { BING_API, BING_DOMAIN } from '~/constants'
import type { ImageInfo, ImageInfoBase, ImageInfoFull } from '~/types'
import { formatDate } from '~/utils/date'

export default defineEventHandler(async () => {
  const date = new Date()
  const currentDate = formatDate(date, 'YYYY-MM-DD')
  const prevousDate = formatDate(new Date(date.getTime() - 24 * 3600 * 1000), 'YYYY-MM-DD')
  const todayData = (await kv.get(currentDate)) as ImageInfoFull
  const yesterDayData = (await kv.get(prevousDate)) as ImageInfoFull

  if (!todayData) {
    const dayInfo = (await $fetch(BING_API)) as ImageInfo
    const imageInfo = dayInfo.images?.[0]
    const imageInfoFull = generateBingFull(imageInfo, currentDate)

    // 数据一致则不写入，直到获取到新的数据
    if (imageInfoFull.urlLink !== yesterDayData.urlLink)
      await kv.set(currentDate, imageInfoFull)

    return imageInfoFull
  }

  return todayData
})

function generateBingFull(imageInfo: ImageInfoBase, currentDate: string): ImageInfoFull {
  const bingImageUrl = imageInfo.url
  return {
    ...imageInfo,
    urlLink: `${BING_DOMAIN}${bingImageUrl}`,
    imageKey: currentDate,
  }
}
