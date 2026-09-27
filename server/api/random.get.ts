export default defineEventHandler(async () => {
  // 走 wall:dates 集合随机取日期，只在有数据的日期中随机
  const data = await getRandomWallImage()

  if (!data) {
    throw createError({
      statusCode: 503,
      statusMessage: '暂时没有可用的随机壁纸，请稍后重试',
    })
  }

  return data
})
