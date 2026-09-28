import type { ImageInfoFull } from '~/types'
import { kv } from '@vercel/kv'

/** 全量日期索引：member = YYYY-MM-DD，score = YYYYMMDD 整数 */
export const WALL_INDEX_KEY = 'wall:index'
/** 全量日期集合：供 SRANDMEMBER 随机取日期 */
export const WALL_DATES_KEY = 'wall:dates'
/** 反向索引：field = fullstartdate（yyyyMMddHHmm），value = 北京日期键，用于按图查重 */
export const WALL_FULLSTART_KEY = 'wall:fullstart'

/**
 * 将日期键（YYYY-MM-DD）转为索引分数（YYYYMMDD）
 */
function dateToScore(dateKey: string): number {
  return Number(dateKey.replaceAll('-', ''))
}

/**
 * 取某个时间范围内实际存在数据的日期键（升序）。
 * 直接走 ZSET 索引，返回的都是有数据的日期，调用方无需再按日历枚举。
 *
 * @param minScore 形如 YYYYMMDD 的整数下界（含）
 * @param maxScore 形如 YYYYMMDD 的整数上界（含）
 */
export async function getDateKeysByScoreRange(minScore: number, maxScore: number): Promise<string[]> {
  return kv.zrange(WALL_INDEX_KEY, minScore, maxScore, { byScore: true })
}

/**
 * 按日期键批量取壁纸数据并过滤掉无效项（一次 MGET）。
 */
export async function mgetWallImages(dateKeys: string[]): Promise<ImageInfoFull[]> {
  if (dateKeys.length === 0)
    return []

  const rows = await kv.mget<(ImageInfoFull | null)[]>(...dateKeys)
  return rows.filter((item): item is ImageInfoFull => Boolean(item?.urlLink))
}

/**
 * 判断某个日期在索引中是否存在（一次 ZSCORE）。
 * 仅查索引、不读数据本体，非法或不存在日期都可在 1 条命令内判否。
 */
export async function wallImageExists(dateKey: string): Promise<boolean> {
  const score = await kv.zscore(WALL_INDEX_KEY, dateKey)
  return score !== null
}

/**
 * 按 Bing 的 fullstartdate 反查它是否已经入库、以及存在哪个北京日期键下。
 * 用于 CN 主链路去重：昨日键缺失时仍能识别「这张图其实已经存过」，
 * 也能发现旧代码把图误存到错误日期键的历史遗留。
 * @returns 已存在时返回对应日期键；不存在返回 null
 */
export async function findDateKeyByFullStart(fullstartdate: string | undefined): Promise<string | null> {
  if (!fullstartdate)
    return null
  const key = await kv.hget<string>(WALL_FULLSTART_KEY, fullstartdate)
  return typeof key === 'string' ? key : null
}

/**
 * 按日期键取单条壁纸数据：先 ZSCORE 判存在（1 命令），命中再 GET（1 命令）。
 * 不存在或数据无效均返回 null，不产生任何废键。
 */
export async function getWallImageByDateKey(dateKey: string): Promise<ImageInfoFull | null> {
  if (!await wallImageExists(dateKey))
    return null

  const data = (await kv.get(dateKey)) as ImageInfoFull | null
  return data?.urlLink ? data : null
}

/**
 * 取某日在索引中「实际有数据」的上一日 / 下一日日期键。
 * 走 ZSET 按分数窗口 + LIMIT 1，返回的都是有数据的相邻日期，而非自然日；
 * 已到索引边界时对应方向返回 null。
 */
export async function getAdjacentDateKeys(dateKey: string): Promise<{
  prevDateKey: string | null
  nextDateKey: string | null
}> {
  const score = dateToScore(dateKey)

  // 日期 score 为 YYYYMMDD 八位整数，99_999_999 恒大于任何合法日期
  // （Upstash REST 不接受 Infinity 作为 ZRANGE 参数）。
  // REV 模式下 Upstash 不会自动交换边界，start/stop 需按「高、低」顺序显式传入。
  const [prevKeys, nextKeys] = await Promise.all([
    kv.zrange<string[]>(WALL_INDEX_KEY, score - 1, 0, { byScore: true, rev: true, offset: 0, count: 1 }),
    kv.zrange<string[]>(WALL_INDEX_KEY, score + 1, 99_999_999, { byScore: true, offset: 0, count: 1 }),
  ])

  return {
    prevDateKey: prevKeys[0] ?? null,
    nextDateKey: nextKeys[0] ?? null,
  }
}

/**
 * 取索引中全部日期键（升序），供站点地图一次性导出。
 * 单条 ZRANGE 命令；仅日期键、无数据本体，约两千余 member 开销可控。
 */
export async function getAllDateKeys(): Promise<string[]> {
  return kv.zrange<string[]>(WALL_INDEX_KEY, 0, -1)
}

/**
 * 取某月实际有数据的日期键（升序），供月历视图使用。
 * 单条 ZRANGEBYSCORE 命令；只返回有图日，前端按自然日渲染时缺图日自然留空。
 */
export async function getDateKeysByMonth(year: number, month: number): Promise<string[]> {
  const minScore = year * 10000 + month * 100 + 1
  const maxScore = year * 10000 + month * 100 + new Date(year, month, 0).getDate()
  return kv.zrange<string[]>(WALL_INDEX_KEY, minScore, maxScore, { byScore: true })
}

/**
 * 取索引中最新的若干条壁纸（RSS / 聚合场景）：
 * ZREVRANGE 按排名倒序取日期键（1 命令）+ MGET 批量读数据（1 命令），固定 2 条命令。
 * 返回结果按日期从新到旧，已过滤无效数据。
 */
export async function getRecentWallImages(limit: number): Promise<ImageInfoFull[]> {
  if (limit <= 0)
    return []

  const dateKeys = await kv.zrange<string[]>(WALL_INDEX_KEY, 0, limit - 1, { rev: true })
  const images = await mgetWallImages(dateKeys)

  // mgetWallImages 不保证原顺序，按日期键重新降序排齐
  return images.sort((a, b) => (a.imageKey! < b.imageKey! ? 1 : -1))
}

/**
 * 随机取一条壁纸数据：先用 SET 索引取随机日期，再读数据。
 * 索引中的日期均为有效数据，正常情况下一次命中。
 *
 * @param maxAttempts 极端不一致时的重试上限
 */
export async function getRandomWallImage(maxAttempts = 3): Promise<ImageInfoFull | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const dateKey = await kv.srandmember(WALL_DATES_KEY)
    if (typeof dateKey !== 'string')
      continue
    const data = (await kv.get(dateKey)) as ImageInfoFull | null
    if (data?.urlLink)
      return data
  }
  return null
}

/**
 * 统一写入收口：写入某日壁纸数据，并同步维护索引（ZSET + SET）。
 *
 * - 数据本体不加 TTL，历史数据长期保留；
 * - 索引成员本就唯一，重复写入幂等；
 * - 索引更新失败不影响主数据写入与用户响应，仅记录告警，
 *   可通过重跑 build-index 修复，避免一次索引抖动导致整个请求 5xx。
 *
 * @returns 是否实际写入（由调用方依据去重条件决定）
 */
export async function saveWallImage(dateKey: string, data: ImageInfoFull): Promise<boolean> {
  const score = dateToScore(dateKey)

  try {
    const pipe = kv.pipeline()
      .set(dateKey, data)
      .zadd(WALL_INDEX_KEY, { score, member: dateKey })
      .sadd(WALL_DATES_KEY, dateKey)
    // 维护 fullstartdate 反向索引，供按图查重；历史数据若无该字段则跳过
    if (data.fullstartdate)
      pipe.hset(WALL_FULLSTART_KEY, { [data.fullstartdate]: dateKey })
    await pipe.exec()
    return true
  }
  catch (error) {
    // 索引流水线失败时降级为只写数据，保证今日壁纸可用
    console.error(`[wall-store] 索引更新失败，降级单写 ${dateKey}:`, error)
    await kv.set(dateKey, data)
    return true
  }
}
