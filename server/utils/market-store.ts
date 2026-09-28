import type { MarketConfig } from '~/constants'
import type { ImageInfoFull } from '~/types'
import { kv } from '@vercel/kv'
import { MARKETS } from '~/constants'

/**
 * 多地区数据存储（叠加式，不影响既有日期单键）。
 *
 * 键设计：
 * - 数据键 `wall:mkt:{date}:{market}`：某日某市场的 ImageInfoFull；
 * - 市场索引 `wall:mkt:index:{date}`：SET，member 为该日实际存到的市场代码。
 *   想知道某日有哪些市场只需一条 SMEMBERS，无需枚举所有市场做 GET。
 *
 * 默认市场 CN 仍存在既有 `{date}` 键中，因此「某日可用市场」恒包含 CN。
 */
const DATA_PREFIX = 'wall:mkt:data'
const INDEX_PREFIX = 'wall:mkt:index'

function dataKey(dateKey: string, market: string): string {
  return `${DATA_PREFIX}:${dateKey}:${market}`
}

function indexKey(dateKey: string): string {
  return `${INDEX_PREFIX}:${dateKey}`
}

/**
 * 取某日某非默认市场的壁纸；不存在返回 null。
 */
export async function getMarketWallImage(
  dateKey: string,
  market: string,
): Promise<ImageInfoFull | null> {
  const data = (await kv.get(dataKey(dateKey, market))) as ImageInfoFull | null
  return data?.urlLink ? data : null
}

/**
 * 列出某日实际可用的市场代码（升序），恒以默认 CN 开头。
 */
export async function getAvailableMarkets(dateKey: string): Promise<string[]> {
  const extra = await kv.smembers(indexKey(dateKey))
  return ['CN', ...MARKETS.map(m => m.code).filter(c => extra.includes(c))]
}

/**
 * 写入某日某市场壁纸并登记市场索引（pipeline 原子）。幂等。
 */
export async function saveMarketWallImage(
  dateKey: string,
  market: string,
  data: ImageInfoFull,
): Promise<void> {
  await kv.pipeline()
    .set(dataKey(dateKey, market), data)
    .sadd(indexKey(dateKey), market)
    .exec()
}

/**
 * 判断某个市场代码是否为受支持的非默认市场。
 */
export function isKnownMarket(market: unknown): market is string {
  return typeof market === 'string' && MARKETS.some(m => m.code === market)
}

/**
 * 取市场配置；调用方应先用 isKnownMarket 校验。
 */
export function getMarketConfig(market: string): MarketConfig | undefined {
  return MARKETS.find(m => m.code === market)
}
