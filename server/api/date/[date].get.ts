import type { DateDetailResponse } from '~/types'
import { fetchMarketOnDemand } from '~/server/utils/market-fetch'
import {
  getAvailableMarkets,
  getMarketWallImage,
  isKnownMarket,
  saveMarketWallImage,
} from '~/server/utils/market-store'

export default defineEventHandler(async (event): Promise<DateDetailResponse> => {
  console.log('[DEBUG date]', event.node.req.url, '| x-now-route-matches =', event.node.req.headers['x-now-route-matches'])
  const rawDate = getRouterParam(event, 'date')

  if (!isValidDateKey(rawDate)) {
    throw createError({
      statusCode: 404,
      statusMessage: '日期格式非法，应为 YYYY-MM-DD',
    })
  }

  // 市场参数：缺省 / CN 走既有日期单键；其余走叠加键
  const rawMarket = getQuery(event).market
  const market = typeof rawMarket === 'string' ? rawMarket.toUpperCase() : 'CN'

  if (market !== 'CN' && !isKnownMarket(market)) {
    throw createError({
      statusCode: 400,
      statusMessage: `不支持的市场 ${rawMarket}，可选 CN/US/GB/JP/DE/FR`,
    })
  }

  let image = market === 'CN'
    ? await getWallImageByDateKey(rawDate)
    : await getMarketWallImage(rawDate, market)

  // 海外市场数据缺失：若在 Bing 可回溯窗口内（近两周），按需补取一次
  if (!image && market !== 'CN') {
    const onDemand = await fetchMarketOnDemand(rawDate, market)
    if (onDemand) {
      image = onDemand
      await saveMarketWallImage(rawDate, market, onDemand)
    }
  }

  if (!image) {
    throw createError({
      statusCode: 404,
      statusMessage: `未找到 ${rawDate}${market !== 'CN' ? ` ${market}` : ''} 的壁纸数据`,
    })
  }

  const { prevDateKey, nextDateKey } = await getAdjacentDateKeys(rawDate)
  const availableMarkets = await getAvailableMarkets(rawDate)

  return {
    image,
    prevDateKey,
    nextDateKey,
    market,
    availableMarkets,
  }
})
