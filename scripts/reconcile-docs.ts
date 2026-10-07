import type { ImageInfoFull } from '~/types'
import { resolve } from 'node:path'
import process from 'node:process'
import { kv } from '@vercel/kv'
/**
 * 一次性 docs 归档校正脚本
 *
 * KV（wall:index + 日期键）是站点最完整、最权威的数据源；docs/*.md 历史上
 * 因脚本缺陷 / 手动误操作出现过：张冠李戴（他月内容）、漏归档、升序、混入污染。
 *
 * 本脚本针对指定月份，以 KV 数据为准重建对应 docs 月度文件：
 *   - 按月从 wall:index 取全部日期键，MGET 取数据；
 *   - 仅保留有效（含 urlLink）记录，按日期降序（月底 → 月初）；
 *   - 条目格式与 README 事件条目一致：### YYYY-MM-DD —— copyright + 图片；
 *   - 默认 dry-run 打印差异，必须传 --write 才落盘。
 *
 * 运行：
 *   node --env-file=.env --import tsx scripts/reconcile-docs.ts              # 校验全部目标月
 *   node --env-file=.env --import tsx scripts/reconcile-docs.ts --write      # 落盘
 *
 * 凭据：KV_REST_API_URL / KV_REST_API_TOKEN（.env）。
 */
import fs from 'fs-extra'

const ROOT_DIR = resolve(process.cwd())
const DOCS_DIR = resolve(ROOT_DIR, 'docs')
const WALL_INDEX_KEY = 'wall:index'

/** 需校正的月份 -> 归档文件相对路径（跨年文件在 docs/YYYY/ 下） */
const TARGETS: Array<{ month: string, rel: string }> = [
  { month: '2023-12', rel: '2023/2023-12.md' },
  { month: '2025-02', rel: '2025/2025-02.md' },
  { month: '2026-02', rel: '2026-02.md' },
  { month: '2026-09', rel: '2026-09.md' },
]

function monthScoreRange(month: string): [number, number] {
  const [y, m] = month.split('-')
  const year = Number(y)
  const mon = Number(m)
  // 月末：下个月 0 号即本月最后一天
  const last = new Date(year, mon, 0).getDate()
  return [Number(`${y}${m}01`), Number(`${y}${m}${String(last).padStart(2, '0')}`)]
}

function renderEntry(dateKey: string, data: ImageInfoFull): string {
  return `### ${dateKey} —— ${data.copyright}\n![${data.copyright}](${data.urlLink})`
}

async function rebuildMonth(month: string, rel: string, write: boolean): Promise<void> {
  const [min, max] = monthScoreRange(month)
  const dateKeys = await kv.zrange<string[]>(WALL_INDEX_KEY, min, max, { byScore: true })
  const rows = await kv.mget<(ImageInfoFull | null)[]>(...dateKeys)

  // 降序、过滤无效
  const pairs = dateKeys
    .map((k, i) => [k, rows[i]] as const)
    .filter(([, v]) => Boolean(v?.urlLink))
    .sort((a, b) => b[0].localeCompare(a[0]))

  const expected = `${pairs.map(([k, v]) => renderEntry(k, v!)).join('\n')}\n`

  const targetPath = resolve(DOCS_DIR, rel)
  const current = await fs.pathExists(targetPath) ? await fs.readFile(targetPath, 'utf-8') : null

  if (current === expected) {
    console.log(`[ok] ${rel} 已与 KV 一致（${pairs.length} 条，降序）`)
    return
  }

  const currentCount = current ? (current.match(/^### /gm)?.length ?? 0) : 0
  console.log(`[diff] ${rel}：当前 ${currentCount} 条 -> KV 期望 ${pairs.length} 条（降序）`)

  if (write) {
    await fs.outputFile(targetPath, expected)
    console.log(`[write] 已重建 ${rel}`)
  }
}

async function main(): Promise<void> {
  const write = process.argv.includes('--write')
  for (const { month, rel } of TARGETS)
    await rebuildMonth(month, rel, write)

  if (!write)
    console.log('[dry-run] 未写入；确认差异后追加 --write 落盘')
}

main().catch((error) => {
  console.error('[fatal] docs 校正失败：', error)
  process.exit(1)
})
