import type { ImageInfo, ImageInfoFull } from '~/types'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
/**
 * README 壁纸归档脚本（每日由 GitHub Actions 调用，亦可手动执行）
 *
 * 职责：
 *   1. 获取今日壁纸（优先线上 API，失败则直连 Bing）；
 *   2. 将今日条目追加到 README.md 的 <!-- events --> 区段顶部；
 *   3. 将非当月条目归档到 docs/ 月度文件，并从 README 移除
 *      （README 始终只保留当月内容；旧版只在跨月当天归档、漏跑即永久缺失，
 *      且不清理 README，导致旧月内容长期堆积）；
 *   4. 将入库数据同步为静态 JSON（public/data/YYYY/MM/DD.json），随提交发布；
 *   5. 将「上个月」的日文件固化为月归档（public/data/YYYY/MM.json）：当月只按日，
 *      自上月起可同时按日、按月访问；月归档从本地日文件聚合，不依赖 KV。
 *
 * 日期口径：
 *   - 一律使用「北京日期键」（由 Bing fullstartdate 推导，推导失败则按当前
 *     北京时刻），与 KV 入库键、imageKey 完全一致；
 *   - 不再使用运行环境本地日期（CI 为 UTC），规避北京凌晨班次把新图标成
 *     前一天、docs 同日图出现错标重复条目的问题。
 *
 * 归档约定：
 *   - docs 月度文件一律按日期降序（月底 → 月初），与历史归档保持一致；
 *   - 文件已存在时按内容比对，缺失条目自动补入并纠正排序，可自愈脏文件；
 *   - 仅归档「日期属于该月」的条目，不混入他月内容。
 *
 * 健壮性约定：
 *   - 所有数据源全失败时，不写入任何兜底假数据，进程以非零退出；
 *   - 抓取统一带超时与重试；
 *   - 全部路径基于仓库根目录，不依赖调用方 cwd；
 *   - 判重使用精确条目标题（### YYYY-MM-DD），不用裸 includes。
 */
import fs from 'fs-extra'
import { BING_API } from '~/constants'
import { resolveDataPath, writeImageJson, writeMonthlyArchive } from '~/scripts/utils/data-file'
import { beijingKeyFromFullStart, getCurrentBeijingDate } from '~/server/utils/beijing-date'
import { generateBingFull } from '~/utils/bing-url'

/** 仓库根目录（本文件位于 <root>/scripts/ 下） */
const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** README 路径 */
const README_PATH = resolve(ROOT_DIR, 'README.md')
/** 归档目录 */
const DOCS_DIR = resolve(ROOT_DIR, 'docs')

/** 线上 API 地址（与 Vercel 部署域名一致）；可用环境变量覆盖以便测试 */
const DEPLOYED_API = process.env.README_DEPLOYED_API ?? 'https://bing.ajycc20.top/api/bing'
/** Bing 数据源地址；可用环境变量覆盖以便测试 */
const BING_SOURCE_API = process.env.README_BING_API ?? BING_API
/** 单次请求超时 */
const FETCH_TIMEOUT_MS = Number(process.env.README_FETCH_TIMEOUT_MS) || 8000
/** 每个数据源的最大尝试次数 */
const MAX_ATTEMPTS = Number(process.env.README_MAX_ATTEMPTS) || 3
/** README 事件区段匹配 */
const EVENTS_REGEX = /<!-- events start -->([\s\S]*?)<!-- events end -->/
/** 归档条目标题匹配：### YYYY-MM-DD */
const ENTRY_HEADING_REGEX = /^### (\d{4}-\d{2}-\d{2})/m

async function main(): Promise<void> {
  // 当前北京日期键（CI 环境为 UTC，不能直接用本地日期）
  const todayDate = getCurrentBeijingDate()
  const baseREADME = await fs.readFile(README_PATH, 'utf-8')
  let baseImageText = extractEvents(baseREADME)

  const readmeHasToday = hasEntryForDate(baseImageText, todayDate)

  // README 与当日 JSON 均已就绪时无需抓取；任一缺失则拉取数据，互不影响
  if (readmeHasToday && await fs.pathExists(resolveDataPath(todayDate))) {
    console.log(`README 与 JSON 均已存在 ${todayDate} 的数据，跳过抓取`)
  }
  else {
    // 获取今日壁纸：全失败时直接抛错，不写兜底假数据
    const todayImageData = await fetchTodayImage(todayDate)
    // 以数据自带 fullstartdate 推导权威北京日期键（与 KV 入库键口径一致）
    const dateKey = beijingKeyFromFullStart(todayImageData.fullstartdate) ?? todayDate

    // 同步静态 JSON：幂等，内容一致则跳过
    if (await writeImageJson(dateKey, todayImageData))
      console.log(`已写入 ${dateKey} 数据 JSON`)
    else
      console.log(`JSON 已存在且内容一致：${dateKey}`)

    // 追加 README 条目：仅当该日期条目尚不存在
    if (!hasEntryForDate(baseImageText, dateKey)) {
      const rendererImage = `![${todayImageData.copyright}](${todayImageData.urlLink})`
      const newEntry = `### ${dateKey} —— ${todayImageData.copyright}\n${rendererImage}\n`
      const merged = baseImageText ? `${newEntry}\n${baseImageText}` : newEntry

      await fs.writeFile(README_PATH, replaceEvents(baseREADME, merged))
      console.log(`已写入 ${dateKey} 条目到 README.md`)

      // 归档以写入后的完整区段为准
      baseImageText = merged
    }
    else {
      console.log(`README 中已存在 ${dateKey} 的条目，跳过追加`)
    }
  }

  // 归档非当月条目到 docs/，并从 README 移除（README 仅保留当月）
  const remaining = await archiveOldEntries(baseImageText)

  // 归档后若 README 内容发生变化（移除了旧月条目），回写
  const normalizedRemaining = remaining.trim()
  const normalizedBase = baseImageText.trim()
  if (normalizedRemaining !== normalizedBase) {
    const latestReadme = await fs.readFile(README_PATH, 'utf-8')
    await fs.writeFile(README_PATH, replaceEvents(latestReadme, normalizedRemaining ? `${normalizedRemaining}\n` : ''))
    console.log('已从 README 移除归档完成的旧月条目')
  }

  // 固化「上个月」为月归档（当月只按日；自上月起按日/按月均可访问）。
  // 聚合自本地日文件、幂等；失败只告警不影响 README 主流程。
  const previousMonth = getPreviousMonthKey(todayDate)
  try {
    const result = await writeMonthlyArchive(previousMonth)
    if (result.wrote)
      console.log(`已固化 ${previousMonth} 月归档（${result.count} 条）`)
    else
      console.log(`${previousMonth} 月归档已存在且内容一致`)
  }
  catch (error) {
    console.warn(`固化 ${previousMonth} 月归档失败：`, (error as Error).message)
  }
}

/** 由北京日期键推算上个月的月份键（YYYY-MM），跨年自动回退到 12 月。 */
function getPreviousMonthKey(dateKey: string): string {
  const year = Number(dateKey.slice(0, 4))
  const month = Number(dateKey.slice(5, 7))
  if (month === 1)
    return `${year - 1}-12`
  return `${year}-${String(month - 1).padStart(2, '0')}`
}

/**
 * 将 README 事件区段中「非当月」的条目归档到 docs 月度文件，并返回归档后
 * 仍应保留在 README 的文本（仅当月条目，保持降序）。
 *
 * 与旧实现的差异：
 *   - 旧版只在跨月当天归档且不清理 README，漏跑则整月永久缺失、旧月长期堆积；
 *   - 这里每次运行都按内容归档所有旧月条目，归档成功即从 README 移除。
 */
async function archiveOldEntries(eventsText: string): Promise<string> {
  const entries = parseEntries(eventsText)
  const currentMonth = getCurrentBeijingDate().slice(0, 7)

  const oldEntries = entries.filter(entry => !entry.date.startsWith(currentMonth))
  const currentEntries = entries.filter(entry => entry.date.startsWith(currentMonth))

  // 按月归集旧条目，逐月累入 docs 归档文件
  const months = [...new Set(oldEntries.map(entry => entry.date.slice(0, 7)))].sort().reverse()
  for (const month of months)
    await syncMonthArchive(month, oldEntries.filter(entry => entry.date.startsWith(month)))

  await moveYearlyFilesToDirs()

  // README 仅保留当月条目，维持降序
  return currentEntries
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(entry => entry.raw)
    .join('\n')
}

/**
 * 将某个月的条目同步到对应 docs 归档文件：
 *   - 已存在的文件按条目合并、去重、统一降序（可自愈升序 / 缺条目的脏文件）；
 *   - 文件缺失时直接以当月条目创建。
 * 仅写入「日期确属该月」的条目。
 */
async function syncMonthArchive(month: string, monthEntries: Array<{ date: string, raw: string }>): Promise<void> {
  const archivePath = await resolveArchivePath(month)

  // 归档文件中已有的有效条目（日期须属于该月，过滤他月污染）
  let existing: Array<{ date: string, raw: string }> = []
  if (await fs.pathExists(archivePath)) {
    existing = parseEntries(await fs.readFile(archivePath, 'utf-8'))
      .filter(entry => entry.date.startsWith(month))
  }

  const byDate = new Map<string, { date: string, raw: string }>()
  for (const entry of existing)
    byDate.set(entry.date, entry)
  // README 来源条目覆盖同日期的旧写法（内容更新）
  for (const entry of monthEntries)
    byDate.set(entry.date, entry)

  const merged = [...byDate.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(entry => entry.raw)
    .join('\n')
    .concat('\n')

  const oldContent = await fs.pathExists(archivePath) ? await fs.readFile(archivePath, 'utf-8') : null
  if (oldContent !== merged) {
    await fs.outputFile(archivePath, merged)
    console.log(`更新归档：${archivePath}（共 ${byDate.size} 条，降序）`)
  }
}

/**
 * 计算某月归档文件的路径：
 * 历史月份归入 docs/YYYY/YYYY-MM.md，当前年份直接放 docs/YYYY-MM.md。
 */
async function resolveArchivePath(month: string): Promise<string> {
  const year = month.slice(0, 4)
  const currentYear = getCurrentBeijingDate().slice(0, 4)
  if (year === currentYear)
    return resolve(DOCS_DIR, `${month}.md`)

  return resolve(DOCS_DIR, year, `${month}.md`)
}

/**
 * 跨年后，将散落在 docs/ 根目录的旧年份文件移动到 docs/YYYY/ 目录。
 * 仅移动目标位置尚不存在的文件，幂等可重复运行。
 */
async function moveYearlyFilesToDirs(): Promise<void> {
  await fs.ensureDir(DOCS_DIR)
  const files = (await fs.readdir(DOCS_DIR)).filter(file => /^\d{4}-\d{2}\.md$/.test(file))
  const currentYear = getCurrentBeijingDate().slice(0, 4)

  for (const file of files) {
    const year = file.slice(0, 4)
    if (year === currentYear)
      continue

    const yearDir = resolve(DOCS_DIR, year)
    await fs.ensureDir(yearDir)
    const currentPath = resolve(DOCS_DIR, file)
    const targetPath = resolve(yearDir, file)
    if (!(await fs.pathExists(targetPath))) {
      await fs.move(currentPath, targetPath)
      console.log(`移动归档：${file} -> ${year}/`)
    }
  }
}

/**
 * 获取今日壁纸：依次尝试线上 API 与直连 Bing，均失败则抛错。
 */
async function fetchTodayImage(todayDate: string): Promise<ImageInfoFull> {
  // 数据源 1：线上已部署 API
  try {
    const data = await fetchJson<ImageInfoFull>(DEPLOYED_API)
    if (data?.urlLink)
      return data
    throw new Error('线上 API 返回数据缺少 urlLink')
  }
  catch (error) {
    console.warn('线上 API 获取失败，改为直连 Bing：', (error as Error).message)
  }

  // 数据源 2：直连 Bing
  const dayInfo = await fetchJson<ImageInfo>(BING_SOURCE_API)
  const imageInfo = dayInfo.images?.[0]
  if (!imageInfo?.url)
    throw new Error('Bing 返回数据中不包含今日壁纸')

  // 同样以 fullstartdate 推导权威北京日期键，推导失败才退回当前北京日期
  const dateKey = beijingKeyFromFullStart(imageInfo.fullstartdate) ?? todayDate
  return generateBingFull(imageInfo, dateKey)
}

/**
 * 带超时与重试的 JSON 请求。
 */
async function fetchJson<T>(url: string): Promise<T> {
  let lastError: unknown

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
      if (!response.ok)
        throw new Error(`HTTP ${response.status}`)
      return await response.json() as T
    }
    catch (error) {
      lastError = error
      console.warn(`请求失败（第 ${attempt}/${MAX_ATTEMPTS} 次）：${url}`)
      if (attempt < MAX_ATTEMPTS)
        await delay(500 * attempt)
    }
  }

  throw new Error(`请求最终失败：${url}；原因：${(lastError as Error).message}`)
}

/** 解析事件区段内的全部条目 */
function parseEntries(eventsText: string): Array<{ date: string, raw: string }> {
  const blocks = eventsText
    .split(/(?=^### )/m)
    .map(block => block.trim())
    .filter(Boolean)

  const entries: Array<{ date: string, raw: string }> = []
  for (const raw of blocks) {
    const match = raw.match(ENTRY_HEADING_REGEX)
    if (match?.[1])
      entries.push({ date: match[1], raw })
  }
  return entries
}

/** 判断事件文本中是否存在指定日期的条目标题 */
function hasEntryForDate(eventsText: string, date: string): boolean {
  return new RegExp(`^### ${date}\\b`, 'm').test(eventsText)
}

/** 提取 README 事件区段内容 */
function extractEvents(readme: string): string {
  const match = readme.match(EVENTS_REGEX)
  return match?.[1] ?? ''
}

/** 替换 README 事件区段内容 */
function replaceEvents(readme: string, events: string): string {
  return readme.replace(EVENTS_REGEX, `<!-- events start -->\n${events}<!-- events end -->`)
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

main().catch((error) => {
  console.error('归档失败：', error)
  process.exit(1)
})
