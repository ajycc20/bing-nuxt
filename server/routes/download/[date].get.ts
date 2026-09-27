import { getPortraitUrlLink, getUHDUrlLink } from '~/utils/bing-url'

/**
 * 原图下载代理：/download/[date]?orientation=landscape|portrait
 *
 * - 复用日期校验与 getWallImageByDateKey：ZSCORE + GET ≤ 2 命令，非法 / 缺失日期 404；
 * - 服务端只做 302 重定向到 Bing CDN，图片流量不经过本函数（无带宽费、无超时风险）；
 * - Content-Disposition 携带规范文件名 bing-YYYY-MM-DD.jpg（竖版加 -portrait 后缀）；
 * - landscape（默认）跳 UHD 原图；portrait 跳同素材 1080x1920 竖图；
 * - 不支持的 orientation 参数返回 400；
 * - 路由由 routeRules 配置 ISR 86400（allowQuery: ['orientation']），CDN 命中 0 命令。
 */
export default defineEventHandler(async (event) => {
  const dateKey = getRouterParam(event, 'date')

  if (!isValidDateKey(dateKey)) {
    throw createError({
      statusCode: 404,
      statusMessage: '日期格式非法，应为 YYYY-MM-DD',
    })
  }

  const orientation = getQuery(event).orientation ?? 'landscape'
  if (orientation !== 'landscape' && orientation !== 'portrait') {
    throw createError({
      statusCode: 400,
      statusMessage: 'orientation 参数仅支持 landscape 或 portrait',
    })
  }

  const image = await getWallImageByDateKey(dateKey)
  if (!image) {
    throw createError({
      statusCode: 404,
      statusMessage: `未找到 ${dateKey} 的壁纸数据`,
    })
  }

  const targetUrl = orientation === 'portrait'
    ? getPortraitUrlLink(image.url)
    : (image.UHDUrlLink || getUHDUrlLink(image.url))

  // 极早期数据若缺少尺寸标记，无法构造目标地址
  if (!targetUrl) {
    throw createError({
      statusCode: 404,
      statusMessage: `${dateKey} 无可用的${orientation === 'portrait' ? '竖版' : 'UHD'}原图地址`,
    })
  }

  const suffix = orientation === 'portrait' ? '-portrait' : ''
  setHeader(event, 'Content-Disposition', `attachment; filename="bing-${dateKey}${suffix}.jpg"`)

  await sendRedirect(event, targetUrl, 302)
})
