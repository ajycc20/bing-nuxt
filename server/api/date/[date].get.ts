import type { DateDetailResponse } from '~/types'

/**
 * 历史详情数据：路径参数版 /api/date/[date]
 *
 * - 日期严格校验（正则 + 真实日历日期 + 不晚于今天），非法即 404；
 * - ZSCORE 判存在（1 命令），命中再 GET（1 命令），不存在同样 404，不产生废键；
 * - 额外返回索引中实际有数据的相邻日期键，供详情页上一日 / 下一日导航；
 * - 整条响应由 routeRules 配置 ISR 86400，CDN 命中时 0 条 KV 命令。
 *
 * 注：数据接口放在 /api/date 前缀下，避免与页面 /date/[date] 路由互相遮蔽。
 */
export default defineEventHandler(async (event): Promise<DateDetailResponse> => {
  const rawDate = getRouterParam(event, 'date')

  if (!isValidDateKey(rawDate)) {
    throw createError({
      statusCode: 404,
      statusMessage: '日期格式非法，应为 YYYY-MM-DD',
    })
  }

  const image = await getWallImageByDateKey(rawDate)
  if (!image) {
    throw createError({
      statusCode: 404,
      statusMessage: `未找到 ${rawDate} 的壁纸数据`,
    })
  }

  const { prevDateKey, nextDateKey } = await getAdjacentDateKeys(rawDate)

  return {
    image,
    prevDateKey,
    nextDateKey,
  }
})
