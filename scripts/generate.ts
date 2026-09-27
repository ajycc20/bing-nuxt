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
 *   3. 补齐历史漏归档的月份（旧逻辑只在跨月当天归档，漏跑即永久缺失）。
 *
 * 健壮性约定：
 *   - 所有数据源全失败时，不写入任何兜底假数据，进程以非零退出；
 *   - 抓取统一带超时与重试；
 *   - 全部路径基于仓库根目录，不依赖调用方 cwd；
 *   - 判重使用精确条目标题（### YYYY-MM-DD），不用裸 includes。
 */
import fs from 'fs-extra'
import { BING_API } from '~/constants'
import { generateBingFull } from '~/utils/bing-url'
import { formatDate } from '~/utils/date'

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
  const todayDate = formatDate(new Date(), 'YYYY-MM-DD')
  const baseREADME = await fs.readFile(README_PATH, 'utf-8')
  let baseImageText = extractEvents(baseREADME)

  // 精确判重：仅匹配以「### 今日日期」开头的条目标题
  if (hasEntryForDate(baseImageText, todayDate)) {
    console.log(`README 中已存在 ${todayDate} 的条目，跳过追加`)
  }
  else {
    // 获取今日壁纸：全失败时直接抛错，不写兜底假数据
    const todayImageData = await fetchTodayImage(todayDate)
    const rendererImage = `![${todayImageData.copyright}](${todayImageData.urlLink})`
    const newEntry = `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}\n`
    const merged = baseImageText ? `${newEntry}\n${baseImageText}` : newEntry

    const newReadme = replaceEvents(baseREADME, merged)
    await fs.writeFile(README_PATH, newReadme)
    console.log(`已写入 ${todayDate} 条目到 README.md`)

    // 归档以写入后的完整区段为准
    baseImageText = merged
  }

  // 补齐历史漏归档月份（无论本次是否新增条目都执行）
  await backfillArchives(baseImageText)
}

/**
 * 从 README 事件区段文本中补齐缺失的月度归档。
 *
 * 旧实现只在「跨月当天」归档上一个月，一旦当天漏跑，该月永不归档。
 * 这里改为读取现有条目，凡是非当前月份、且归档文件缺失的，统一补齐。
 */
async function backfillArchives(eventsText: string): Promise<void> {
  const entries = parseEntries(eventsText)
  const months = new Set(entries.map(entry => entry.date.slice(0, 7)))
  const currentMonth = formatDate(new Date(), 'YYYY-MM')

  for (const month of months) {
    // 当月内容仍在变化，不归档
    if (month === currentMonth)
      continue

    const archivePath = await resolveArchivePath(month)
    if (await fs.pathExists(archivePath))
      continue

    // 归档该月全部条目，按日期升序（README 为降序，这里翻转）
    const monthEntries = entries
      .filter(entry => entry.date.startsWith(month))
      .sort((a, b) => a.date.localeCompare(b.date))
    const content = monthEntries.map(entry => entry.raw).join('\n')
    await fs.outputFile(archivePath, content)
    console.log(`补齐归档：${archivePath}`)
  }

  await moveYearlyFilesToDirs()
}

/**
 * 计算某月归档文件的路径：
 * 历史月份归入 docs/YYYY/YYYY-MM.md，当前年份直接放 docs/YYYY-MM.md。
 */
async function resolveArchivePath(month: string): Promise<string> {
  const year = month.slice(0, 4)
  const currentYear = String(new Date().getFullYear())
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
  const currentYear = String(new Date().getFullYear())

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

  return generateBingFull(imageInfo, todayDate)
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
