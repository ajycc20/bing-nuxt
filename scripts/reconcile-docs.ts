import type { ImageInfoFull } from '~/types'
import { resolve } from 'node:path'
import process from 'node:process'
import { kv } from '@vercel/kv'
/**
 * docs 归档校正脚本（全量月份）
 *
 * KV（wall:index + 日期键）是站点最完整、最权威的数据源；docs/*.md 历史上
 * 因脚本缺陷 / 手动误操作出现过：张冠李戴（他月内容）、漏归档、升序、混入
 * 污染，以及北京凌晨班次把新图标成前一天导致的错标标题 / 同日重复条目。
 *
 * 本脚本以 KV 数据为准，逐月重建 docs 月度文件：
 *   - ZRANGE 取全部日期键，按批 MGET 取数据（控制单次请求体积）；
 *   - 仅保留有效（含 urlLink）记录，按月归集、月内按日期降序；
 *   - 条目格式与 README 事件条目一致：### YYYY-MM-DD —— copyright + 图片，
 *     标题一律使用 KV 权威日期键，历史错标标题随之修正；
 *   - 文件已一致则跳过，不删除任何文件（多余/脏文件仅保留，不影响正确性）；
 *   - 默认 dry-run 打印差异，必须传 --write 才落盘。
 *
 * 运行：
 *   node --env-file=.env --import tsx scripts/reconcile-docs.ts             # 校验
 *   node --env-file=.env --import tsx scripts/reconcile-docs.ts --write     # 落盘
 *
 * 凭据：KV_REST_API_URL / KV_REST_API_TOKEN（.env）。
 */
import fs from 'fs-extra'
import { getCurrentBeijingDate } from '~/server/utils/beijing-date'
import { WALL_INDEX_KEY } from '~/server/utils/wall-store'

/** 每批 MGET 的日期键数量 */
const BATCH_SIZE = 200

const ROOT_DIR = resolve(process.cwd())
const DOCS_DIR = resolve(ROOT_DIR, 'docs')

/** 月度归档路径：当前年份直接放 docs/，历史年份放 docs/YYYY/ */
function resolveArchivePath(month: string): string {
  const year = month.slice(0, 4)
  const currentYear = getCurrentBeijingDate().slice(0, 4)
  if (year === currentYear)
    return resolve(DOCS_DIR, `${month}.md`)
  return resolve(DOCS_DIR, year, `${month}.md`)
}

/**
 * 事件条目渲染。为与历史 docs 归档格式保持一致（避免把全部文件仅因标点 /
 * 空行差异重写），分隔符使用双 em dash + 空格。
 */
function renderEntry(dateKey: string, data: ImageInfoFull): string {
  return `### ${dateKey} —— ${data.copyright}\n![${data.copyright}](${data.urlLink})`
}

async function main(): Promise<void> {
  const write = process.argv.includes('--write')

  const dateKeys = await kv.zrange<string[]>(WALL_INDEX_KEY, 0, -1)

  // 月 -> 该月有效记录（保持升序读入，渲染前再降序）
  const byMonth = new Map<string, Array<{ dateKey: string, data: ImageInfoFull }>>()
  let invalid = 0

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
        continue
      }
      const month = dateKey.slice(0, 7)
      const list = byMonth.get(month) ?? []
      list.push({ dateKey, data })
      byMonth.set(month, list)
    }
  }

  let changed = 0
  let unchanged = 0

  for (const month of [...byMonth.keys()].sort()) {
    const records = byMonth.get(month)!
      .slice()
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    const expected = `${records.map(({ dateKey, data }) => renderEntry(dateKey, data)).join('\n\n')}\n`

    const targetPath = resolveArchivePath(month)
    const current = await fs.pathExists(targetPath) ? await fs.readFile(targetPath, 'utf-8') : null

    if (current === expected) {
      unchanged++
      continue
    }

    const currentCount = current ? (current.match(/^### /gm)?.length ?? 0) : 0
    console.log(`[diff] ${month}：当前 ${currentCount} 条 -> KV 期望 ${records.length} 条（降序）`)
    changed++

    if (write) {
      await fs.outputFile(targetPath, expected)
      console.log(`[write] 已重建 ${month}`)
    }
  }

  console.log('----- 校正统计 -----')
  console.log(`月份一致跳过：${unchanged}；存在差异：${changed}；无效记录：${invalid}`)
  if (!write)
    console.log('[dry-run] 未写入；确认差异后追加 --write 落盘')
}

main().catch((error) => {
  console.error('[fatal] docs 校正失败：', error)
  process.exit(1)
})
