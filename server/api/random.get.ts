import { kv } from '@vercel/kv'
import { START_DATE } from '~/constants'
import { formatDate, getRandomDate } from '~/utils/date'
import type { ImageInfoFull } from '~/types'

/** 单次请求的最大重试次数，避免数据空窗期无界递归刷命令 */
const MAX_ATTEMPTS = 5

export default defineEventHandler(async () => {
  const currentDate = formatDate(new Date(), 'YYYY-MM-DD')

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const randomDate = getRandomDate(START_DATE, currentDate)
    const randomData = (await kv.get(randomDate)) as ImageInfoFull | null

    if (randomData?.urlLink)
      return randomData
  }

  // 连续多次未命中，返回明确状态而不是无限递归
  throw createError({
    statusCode: 503,
    statusMessage: '暂时没有可用的随机壁纸，请稍后重试',
  })
})
