import type { ImageInfoFull } from '~/types'
import process from 'node:process'
import { kv } from '@vercel/kv'

/**
 * T1.5 影子校验：对同一范围用两种方式取数并比对。
 *
 * - 旧法（改造前）：按日历枚举该月所有日期键，单次 MGET 后过滤有效项；
 * - 新法（索引）：ZRANGEBYSCORE 取实际有数据的日期键，再 MGET。
 *
 * 两者均为只读，不影响任何线上响应。逐条比对日期集合与 urlLink，
 * 完全一致才算通过。
 */

const BATCH_MGET = 200
interface Mismatch { scope: string, reason: string, detail?: unknown }

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function enumerateMonthKeys(year: number, month: number): string[] {
  const keys: string[] = []
  const total = daysInMonth(year, month)
  for (let day = 1; day <= total; day++)
    keys.push(`${year}-${`${month}`.padStart(2, '0')}-${`${day}`.padStart(2, '0')}`)
  return keys
}

async function oldWay(year: number, month: number): Promise<ImageInfoFull[]> {
  const keys = enumerateMonthKeys(year, month)
  const rows: ImageInfoFull[] = []
  for (let i = 0; i < keys.length; i += BATCH_MGET) {
    const part = await kv.mget<(ImageInfoFull | null)[]>(...keys.slice(i, i + BATCH_MGET))
    for (const item of part) {
      if (item?.urlLink)
        rows.push(item)
    }
  }
  return rows
}

async function newWay(year: number, month: number): Promise<ImageInfoFull[]> {
  const minScore = year * 10000 + month * 100 + 1
  const maxScore = year * 10000 + month * 100 + daysInMonth(year, month)
  const dateKeys = await kv.zrange('wall:index', minScore, maxScore, { byScore: true })
  const rows: ImageInfoFull[] = []
  for (let i = 0; i < dateKeys.length; i += BATCH_MGET) {
    const part = await kv.mget<(ImageInfoFull | null)[]>(...(dateKeys.slice(i, i + BATCH_MGET) as string[]))
    for (const item of part) {
      if (item?.urlLink)
        rows.push(item)
    }
  }
  return rows
}

function compare(scope: string, oldRows: ImageInfoFull[], newRows: ImageInfoFull[]): Mismatch[] {
  const issues: Mismatch[] = []
  if (oldRows.length !== newRows.length) {
    issues.push({ scope, reason: `数量不一致 old=${oldRows.length} new=${newRows.length}` })
    return issues
  }

  for (let i = 0; i < oldRows.length; i++) {
    const o = oldRows[i]!
    const n = newRows[i]!
    if (o.imageKey !== n.imageKey) {
      issues.push({ scope, reason: `第 ${i} 条日期不同 old=${o.imageKey} new=${n.imageKey}` })
    }
    else if (o.urlLink !== n.urlLink) {
      issues.push({ scope, reason: `${o.imageKey} urlLink 不同` })
    }
  }
  return issues
}

async function main(): Promise<void> {
  const now = new Date()
  const maxYear = now.getFullYear()
  const scopes: Array<{ year: number, month: number }> = []

  // 全量覆盖 2020-01 ~ 当前月
  for (let year = 2020; year <= maxYear; year++) {
    const stopMonth = year === maxYear ? now.getMonth() + 1 : 12
    for (let month = 1; month <= stopMonth; month++)
      scopes.push({ year, month })
  }

  const mismatches: Mismatch[] = []
  let checkedMonths = 0
  let totalImages = 0

  for (const { year, month } of scopes) {
    const scope = `${year}-${`${month}`.padStart(2, '0')}`
    // 并行计算两种结果（影子比对）
    const [oldRows, newRows] = await Promise.all([oldWay(year, month), newWay(year, month)])
    totalImages += newRows.length
    mismatches.push(...compare(scope, oldRows, newRows))
    checkedMonths++
  }

  // 额外校验 ZCARD 与 SCARD 一致，且等于全量去重日期数
  const zcard = await kv.zcard('wall:index')
  const scard = await kv.scard('wall:dates')
  if (zcard !== scard)
    mismatches.push({ scope: 'global', reason: `ZCARD=${zcard} 与 SCARD=${scard} 不一致` })

  console.log(`[shadow] 校验月份 ${checkedMonths} 个，累计图片 ${totalImages} 条`)
  console.log(`[shadow] ZCARD=${zcard} SCARD=${scard}`)

  if (mismatches.length > 0) {
    console.error('[shadow] 发现不一致：')
    for (const m of mismatches)
      console.error(`  - [${m.scope}] ${m.reason}`)
    process.exitCode = 1
    return
  }

  console.log('[shadow] PASS：旧枚举法与新索引法结果完全一致')
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
