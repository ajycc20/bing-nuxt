import type { ImageInfoFull } from '~/types'
import process from 'node:process'
/**
 * 一次性索引迁移脚本（T1.1）
 *
 * 扫描库中所有形如 YYYY-MM-DD 的数据键，校验其确有图片后构建：
 *   - ZSET wall:index   member=YYYY-MM-DD, score=YYYYMMDD（可排序、可按月做范围查询）
 *   - SET  wall:dates   member=YYYY-MM-DD（供 SRANDMEMBER 随机取日期）
 *
 * 特性：
 *   - 使用 SCAN 游标遍历，不在服务端使用 KEYS，避免阻塞 Redis
 *   - 分批 MGET 校验，命令数 = SCAN 次数 + ceil(有效候选/BATCH) + 少量写入
 *   - 幂等：ZADD / SADD 重复执行结果一致；可重复运行
 *   - --rebuild：先删除两个索引再全量重建
 *
 * 运行：pnpm tsx scripts/build-index.ts [--rebuild]
 * 凭据：从环境读取 KV_REST_API_URL / KV_REST_API_TOKEN（.env 自动加载）
 */
import { kv } from '@vercel/kv'

const INDEX_ZSET = 'wall:index'
const DATES_SET = 'wall:dates'
const BATCH = 200
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

async function main(): Promise<void> {
  const rebuild = process.argv.includes('--rebuild')
  if (rebuild) {
    await kv.del(INDEX_ZSET, DATES_SET)
    console.log('[rebuild] 已清空旧索引')
  }

  const candidates: string[] = []
  let scanned = 0

  // SCAN 遍历所有键，仅保留形态为日期的候选
  for await (const key of kv.scanIterator({ count: 500 })) {
    scanned++
    if (DATE_KEY.test(key))
      candidates.push(key)
  }
  console.log(`[scan] 遍历键 ${scanned} 个，日期形态候选 ${candidates.length} 个`)

  // 按日期升序，便于范围与后续核对
  candidates.sort()

  let indexed = 0
  for (let i = 0; i < candidates.length; i += BATCH) {
    const slice = candidates.slice(i, i + BATCH)

    // 一次 MGET 校验该批候选确实含图片
    const rows = await kv.mget<(ImageInfoFull | null)[]>(...slice)
    const valid = slice.filter((_, idx) => Boolean(rows[idx]?.urlLink))

    if (valid.length > 0) {
      const pipe = kv.pipeline()
      for (const date of valid) {
        const score = Number(date.replaceAll('-', ''))
        pipe.zadd(INDEX_ZSET, { score, member: date })
        pipe.sadd(DATES_SET, date)
      }
      await pipe.exec()
      indexed += valid.length
    }

    console.log(`[batch] ${i + slice.length}/${candidates.length}，本批有效 ${valid.length}`)
  }

  const total = await kv.zcard(INDEX_ZSET)
  console.log(`[done] 写入索引 ${indexed} 条，ZSET 当前总数 ${total}`)

  if (total !== indexed && !rebuild) {
    console.log('[note] 总数大于本次写入，说明为增量运行（索引中保留了此前已存在的成员）')
  }
}

main().catch((error) => {
  console.error('[fatal] 索引迁移失败：', error)
  process.exitCode = 1
})
