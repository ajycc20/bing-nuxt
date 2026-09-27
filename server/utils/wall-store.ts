import { kv } from '@vercel/kv'
import type { ImageInfoFull } from '~/types'

/** 全量日期索引：member = YYYY-MM-DD，score = YYYYMMDD 整数 */
export const WALL_INDEX_KEY = 'wall:index'
/** 全量日期集合：供 SRANDMEMBER 随机取日期 */
export const WALL_DATES_KEY = 'wall:dates'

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
    await kv.pipeline()
      .set(dateKey, data)
      .zadd(WALL_INDEX_KEY, { score, member: dateKey })
      .sadd(WALL_DATES_KEY, dateKey)
      .exec()
    return true
  }
  catch (error) {
    // 索引流水线失败时降级为只写数据，保证今日壁纸可用
    console.error(`[wall-store] 索引更新失败，降级单写 ${dateKey}:`, error)
    await kv.set(dateKey, data)
    return true
  }
}
