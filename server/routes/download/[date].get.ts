import { BING_DOMAIN } from '~/constants'
import { fetchMarketOnDemand } from '~/server/utils/market-fetch'
import {
  getMarketWallImage,
  isKnownMarket,
  saveMarketWallImage,
} from '~/server/utils/market-store'
import { getPortraitUrlLink, getUHDUrlLink } from '~/utils/bing-url'

/**
 * 原图下载代理：/download/[date]?orientation=landscape|portrait&market=CN|US|...
 *
 * - CN（默认）读既有日期单键；海外市场读叠加键，缺失且在 Bing 可回溯
 *   窗口内时按需补取，逻辑与详情接口一致；
 * - 服务端只做 302 重定向到 Bing CDN，图片流量不经过本函数（无带宽费、无超时风险）；
 * - Content-Disposition 携带规范文件名 bing-YYYY-MM-DD[-market][-portrait].jpg；
 * - landscape（默认）跳 UHD 原图；portrait 跳同素材 1080x1920 竖图；
 * - 不支持的 orientation 参数返回 400；
 * - 路由由 routeRules 配置 ISR 86400（allowQuery: ['orientation', 'market']），CDN 命中 0 命令。
 */
export default defineEventHandler(async (event) => {
  const dateKey = getRouterParam(event, 'date')

  if (!isValidDateKey(dateKey)) {
    throw createError({
      statusCode: 404,
      statusMessage: '日期格式非法，应为 YYYY-MM-DD',
    })
  }

  const query = getQuery(event)

  const orientation = query.orientation ?? 'landscape'
  if (orientation !== 'landscape' && orientation !== 'portrait') {
    throw createError({
      statusCode: 400,
      statusMessage: 'orientation 参数仅支持 landscape 或 portrait',
    })
  }

  const rawMarket = query.market
  const market = typeof rawMarket === 'string' ? rawMarket.toUpperCase() : 'CN'
  if (market !== 'CN' && !isKnownMarket(market)) {
    throw createError({
      statusCode: 400,
      statusMessage: `不支持的市场 ${rawMarket}，可选 CN/US/GB/JP/DE/FR`,
    })
  }

  let image = market === 'CN'
    ? await getWallImageByDateKey(dateKey)
    : await getMarketWallImage(dateKey, market)

  if (!image && market !== 'CN') {
    const onDemand = await fetchMarketOnDemand(dateKey, market)
    if (onDemand) {
      image = onDemand
      await saveMarketWallImage(dateKey, market, onDemand)
    }
  }

  if (!image) {
    throw createError({
      statusCode: 404,
      statusMessage: `未找到 ${dateKey}${market !== 'CN' ? ` ${market}` : ''} 的壁纸数据`,
    })
  }

  // 海外市场图片在 www.bing.com，CN 在 cn.bing.com；URL 推导需用对应域名
  const imageDomain = market === 'CN' ? BING_DOMAIN : 'https://www.bing.com'

  const targetUrl = orientation === 'portrait'
    ? getPortraitUrlLink(image.url, imageDomain)
    : (image.UHDUrlLink || getUHDUrlLink(image.url, imageDomain))

  // 极早期数据若缺少尺寸标记，无法构造目标地址
  if (!targetUrl) {
    throw createError({
      statusCode: 404,
      statusMessage: `${dateKey} 无可用的${orientation === 'portrait' ? '竖版' : 'UHD'}原图地址`,
    })
  }

  const marketSuffix = market === 'CN' ? '' : `-${market.toLowerCase()}`
  const suffix = orientation === 'portrait' ? '-portrait' : ''
  setHeader(event, 'Content-Disposition', `attachment; filename="bing-${dateKey}${marketSuffix}${suffix}.jpg"`)

  await sendRedirect(event, targetUrl, 302)
})
