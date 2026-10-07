import type { ImageInfoFull } from '~/types'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { kv } from '@vercel/kv'
/**
 * 一次性存量导出脚本：将 KV 中全部 CN 壁纸导出为本地静态 JSON。
 *
 * KV（wall:index + 日期键）是最完整、最权威的数据源。本脚本：
 *   - ZRANGE 取全部日期键（升序），按批 MGET 取数据（规避单次 URL 过长）；
 *   - 仅导出有效（含 urlLink）记录；
 *   - 校验日期键与 fullstartdate 推导的北京日期键是否一致，不一致仅告警、
 *     以 KV 键为准（键本身是入库时确定的权威归属）；
 *   - 写入 public/data/YYYY/MM/DD.json，与每日链路共用同一幂等写盘逻辑；
 *   - 默认 dry-run，只统计将写入的文件数与体积；必须传 --write 才落盘。
 *
 * 运行：
 *   node --env-file=.env --import tsx scripts/export-data.ts             # dry-run
 *   node --env-file=.env --import tsx scripts/export-data.ts --write     # 落盘
 *
 * 凭据：KV_REST_API_URL / KV_REST_API_TOKEN（.env）。
 */
import { stringifyImage, writeImageJson } from '~/scripts/utils/data-file'
import { beijingKeyFromFullStart } from '~/server/utils/beijing-date'
import { WALL_INDEX_KEY } from '~/server/utils/wall-store'

/** 每批 MGET 的日期键数量，控制单次 REST 请求体积 */
const BATCH_SIZE = 200

async function main(): Promise<void> {
  const write = process.argv.includes('--write')

  const dateKeys = await kv.zrange<string[]>(WALL_INDEX_KEY, 0, -1)
  console.log(`wall:index 共 ${dateKeys.length} 个日期键`)

  let valid = 0
  let written = 0
  let skipped = 0
  let invalid = 0
  let totalBytes = 0

  for (let start = 0; start < dateKeys.length; start += BATCH_SIZE) {
    const batch = dateKeys.slice(start, start + BATCH_SIZE)
    const rows = await kv.mget<(ImageInfoFull | null)[]>(...batch)

    for (let i = 0; i < batch.length; i++) {
      const dateKey = batch[i]
      const data = rows[i]

      if (!dateKey)
        continue

      if (!data?.urlLink) {
        invalid++
        console.warn(`[invalid] ${dateKey} 无有效数据，跳过`)
        continue
      }

      valid++

      // 校验键与 fullstartdate 推导结果
      const derived = beijingKeyFromFullStart(data.fullstartdate)
      if (derived && derived !== dateKey)
        console.warn(`[mismatch] 键 ${dateKey} 与 fullstartdate 推导 ${derived} 不一致，以 KV 键为准`)

      totalBytes += Buffer.byteLength(stringifyImage(data))

      if (write) {
        const didWrite = await writeImageJson(dateKey, data)
        if (didWrite)
          written++
        else
          skipped++
      }
    }
  }

  console.log('----- 导出统计 -----')
  console.log(`有效记录：${valid}；无效跳过：${invalid}`)
  console.log(`总体积：约 ${(totalBytes / 1024 / 1024).toFixed(2)} MB`)
  if (write)
    console.log(`实际写入：${written}；已一致跳过：${skipped}`)
  else
    console.log('[dry-run] 未写入；确认无误后追加 --write 落盘')
}

main().catch((error) => {
  console.error('[fatal] 存量导出失败：', error)
  process.exit(1)
})
