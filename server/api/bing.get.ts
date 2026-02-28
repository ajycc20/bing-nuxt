import { kv } from '@vercel/kv'
import { BING_API, BING_DOMAIN } from '~/constants'
import type { ImageInfo, ImageInfoBase, ImageInfoFull } from '~/types'
import { getTodayAndYesterdayDate } from '~/utils/date'

export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400'
  })

  const { currentDate, previousDate } = getTodayAndYesterdayDate('YYYY-MM-DD')
  const todayData = (await kv.get(currentDate)) as ImageInfoFull
  const yesterDayData = (await kv.get(previousDate)) as ImageInfoFull

  if (!todayData) {
    const dayInfo = (await $fetch(BING_API)) as ImageInfo

    const imageInfo = dayInfo.images?.[0]
    if (!imageInfo) {
      return {
        url: '',
        urlbase: '',
        copyright: '',
        copyrightlink: '',
        title: '',
        quiz: '',
        wp: false,
        hsh: '',
        drk: 0,
        top: 0,
        bot: 0,
        startdate: '',
        fullstartdate: '',
        enddate: '',
        hs: [],
        urlLink: '',
        UHDUrlLink: '',
        imageKey: currentDate
      }
    }
    const imageInfoFull = generateBingFull(imageInfo, currentDate)

    // 数据一致则不写入，直到获取到新的数据
    if (imageInfoFull.urlLink !== yesterDayData?.urlLink)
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
    UHDUrlLink: getUHDUrlLink(bingImageUrl),
    imageKey: currentDate,
  }
}

function getUHDUrlLink(baseImageUrl: string = ''): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)
  let resUrl = ''

  if (flagIndex !== -1)
    resUrl = `${BING_DOMAIN}${baseImageUrl.substring(0, flagIndex)}UHD.jpg&qlt=100`
  return resUrl
}
