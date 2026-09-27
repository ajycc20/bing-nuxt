/**
 * 月历数据接口：/api/calendar/2024-05
 *
 * - ZRANGEBYSCORE 单命令取回当月有图日期，无数据本体传输；
 * - 合法但无数据的月份返回空数组，月历自然显示全空；
 * - 非法 / 未来月份 404。
 */
export default defineEventHandler((event) => {
  const monthKey = getRouterParam(event, 'month')

  if (!isValidMonthKey(monthKey)) {
    throw createError({
      statusCode: 404,
      statusMessage: '月份不存在或格式非法，应为 YYYY-MM，例如 2024-05',
    })
  }

  const year = Number(monthKey.slice(0, 4))
  const month = Number(monthKey.slice(5, 7))
  return getDateKeysByMonth(year, month)
})
