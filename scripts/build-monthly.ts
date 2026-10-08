/**
 * 存量月归档一次性固化脚本（纯本地文件，不访问 KV）
 *
 * 将 public/data/YYYY/MM/ 下已有的日文件，按「历史月份」聚合固化为
 * public/data/YYYY/MM.json（升序裸数组）。当月仍在逐日新增，自动跳过，
 * 由每日链路在跨入下月后固化。
 *
 * 用法：
 *   pnpm build:monthly              dry-run，列出将固化的月份与条数，不写盘
 *   pnpm build:monthly --write      全量固化全部历史月份（幂等，可重复运行）
 *   pnpm build:monthly 2023-08      仅处理指定月份（可与 --write 组合）
 *
 * 无任何日文件的月份跳过；月归档内容一致也跳过。日后若日文件有修订，
 * 重跑本脚本即可让月归档重新对齐。
 */
import process from 'node:process'
import fs from 'fs-extra'
import { DATA_DIR, listDailyFiles, writeMonthlyArchive } from '~/scripts/utils/data-file'
import { getCurrentBeijingDate } from '~/server/utils/beijing-date'

async function main(): Promise<void> {
  const write = process.argv.includes('--write')
  const onlyMonth = process.argv.slice(2).find(arg => /^\d{4}-\d{2}$/.test(arg))
  const currentMonth = getCurrentBeijingDate().slice(0, 7)

  const monthKeys = onlyMonth
    ? [onlyMonth]
    : await discoverMonths()

  // 当月不固化；指定月份为当月时给出明确提示
  const targets = monthKeys
    .filter(month => month <= currentMonth)
    .sort()

  if (!onlyMonth) {
    console.log(`扫描到 ${monthKeys.length} 个月份；当月 ${currentMonth} 不参与固化`)
  }

  let written = 0
  let skipped = 0
  let empty = 0

  for (const monthKey of targets) {
    if (monthKey === currentMonth)
      continue
    const days = await listDailyFiles(monthKey)
    if (days.length === 0) {
      empty++
      continue
    }
    try {
      const result = write
        ? await writeMonthlyArchive(monthKey)
        : { wrote: true, count: days.length }
      if (result.wrote) {
        written++
        console.log(`${write ? '[write] ' : '[dry-run] '}${monthKey}：${result.count} 条`)
      }
      else {
        skipped++
        console.log(`[skip] ${monthKey}：月归档已一致（${result.count} 条）`)
      }
    }
    catch (error) {
      console.warn(`[error] ${monthKey} 固化失败：`, (error as Error).message)
    }
  }

  console.log('----- 月归档统计 -----')
  console.log(`待写入/已写入：${written}；已一致跳过：${skipped}；无日文件跳过：${empty}`)
  if (!write)
    console.log('[dry-run] 未写盘；确认后追加 --write 落盘')
}

/** 扫描数据目录，从「年份/两位月份」子目录结构推导全部月份键。 */
async function discoverMonths(): Promise<string[]> {
  if (!await fs.pathExists(DATA_DIR))
    return []
  const years = (await fs.readdir(DATA_DIR))
    .filter(file => /^\d{4}$/.test(file))
    .sort()
  const monthKeys: string[] = []
  for (const year of years) {
    const yearDir = `${DATA_DIR}/${year}`
    const entries = await fs.readdir(yearDir)
    for (const entry of entries) {
      // 月份目录（目录内聚合日文件）；同月的 MM.json 是归档文件，不是目录
      const full = `${yearDir}/${entry}`
      if (/^\d{2}$/.test(entry) && (await fs.stat(full)).isDirectory())
        monthKeys.push(`${year}-${entry}`)
    }
  }
  return monthKeys
}

main().catch((error) => {
  console.error('[fatal] 月归档固化失败：', error)
  process.exit(1)
})
