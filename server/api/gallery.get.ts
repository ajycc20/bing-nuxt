export default defineEventHandler(async (event) => {
  // 设置 Edge Cache 缓存头，缓存4小时
  setResponseHeaders(event, {
    'Cache-Control': 's-maxage=14400, stale-while-revalidate=1800',
    'Vercel-CDN-Cache-Control': 's-maxage=14400',
  })

  const query = getQuery(event)
  const year = parseYear(query.year)
  const month = parseMonth(query.month)

  // 从 ZSET 索引取该范围内「实际有数据」的日期键
  const minScore = month > 0 ? year * 10000 + month * 100 + 1 : year * 10000 + 101
  const maxScore = month > 0
    ? year * 10000 + month * 100 + daysInMonth(year, month)
    : year * 10000 + 1231

  const dateKeys = await getDateKeysByScoreRange(minScore, maxScore)

  // 一次 MGET 取回，整条链路固定 2 条 Redis 命令（ZRANGE + MGET）
  return mgetWallImages(dateKeys)
})
