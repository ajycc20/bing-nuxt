import type { ImageInfoFull } from '~/types'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'fs-extra'

/**
 * 静态 JSON 数据集工具（仅 CN）
 *
 * 数据目录位于 public/data/ 下：构建时随 public/ 原样发布，访问
 * /data/YYYY/MM/DD.json 由 CDN 直接返回静态文件，不经过服务端函数、
 * 不读写 KV，因此不产生 KV 命令或函数调用开销。
 *
 * 每日链路（scripts/generate.ts）与存量导出链路（scripts/export-data.ts）
 * 共用本模块，保证路径、序列化格式与幂等策略完全一致。
 */

/** 仓库根目录（本文件位于 <root>/scripts/utils/ 下） */
const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
/** 公开静态数据集目录（发布为 /data/...） */
export const DATA_DIR = resolve(ROOT_DIR, 'public', 'data')

/** 北京日期键校验：YYYY-MM-DD */
const DATE_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
/** 月份键校验：YYYY-MM */
const MONTH_KEY_REGEX = /^(\d{4})-(\d{2})$/

/**
 * 由北京日期键计算 JSON 文件路径：public/data/YYYY/MM/DD.json。
 * 非法日期键直接抛错，避免写出越界路径。
 */
export function resolveDataPath(dateKey: string): string {
  const match = DATE_KEY_REGEX.exec(dateKey)
  if (!match)
    throw new Error(`非法日期键：${dateKey}`)
  const year = match[1]
  const month = match[2]
  const day = match[3]
  if (!year || !month || !day)
    throw new Error(`非法日期键：${dateKey}`)
  return resolve(DATA_DIR, year, month, `${day}.json`)
}

/**
 * 稳定序列化：2 空格缩进 + 末尾换行。
 * 入库对象键序固定，相同数据重复序列化结果字节一致，保证重复运行零 diff。
 */
export function stringifyImage(data: ImageInfoFull): string {
  return `${JSON.stringify(data, null, 2)}\n`
}

/**
 * 判断某日 JSON 是否已经是最新内容（不存在或内容不同均视为待写入）。
 */
export async function imageJsonUpToDate(dateKey: string, data: ImageInfoFull): Promise<boolean> {
  const targetPath = resolveDataPath(dateKey)
  if (!await fs.pathExists(targetPath))
    return false
  return (await fs.readFile(targetPath, 'utf-8')) === stringifyImage(data)
}

/**
 * 幂等写入：内容一致则跳过，不一致才落盘。
 * @returns 是否实际写入
 */
export async function writeImageJson(dateKey: string, data: ImageInfoFull): Promise<boolean> {
  if (await imageJsonUpToDate(dateKey, data))
    return false
  await fs.outputFile(resolveDataPath(dateKey), stringifyImage(data))
  return true
}

/**
 * 由月份键计算月归档路径：public/data/YYYY/MM.json。
 * 注意与日目录 public/data/YYYY/MM/ 是同名兄弟，互不冲突。
 */
export function resolveMonthlyPath(monthKey: string): string {
  const match = MONTH_KEY_REGEX.exec(monthKey)
  if (!match)
    throw new Error(`非法月份键：${monthKey}`)
  const year = match[1]
  const month = match[2]
  if (!year || !month)
    throw new Error(`非法月份键：${monthKey}`)
  return resolve(DATA_DIR, year, `${month}.json`)
}

/**
 * 列出某月目录下已固化的全部日文件，返回升序（月初 → 月底）日期键。
 * 月份目录不存在时返回空数组。
 */
export async function listDailyFiles(monthKey: string): Promise<string[]> {
  const match = MONTH_KEY_REGEX.exec(monthKey)
  if (!match)
    throw new Error(`非法月份键：${monthKey}`)
  const year = match[1]
  const month = match[2]
  if (!year || !month)
    throw new Error(`非法月份键：${monthKey}`)
  const monthDir = resolve(DATA_DIR, year, month)
  if (!await fs.pathExists(monthDir))
    return []
  const files = await fs.readdir(monthDir)
  return files
    .filter(file => /^\d{2}\.json$/.test(file))
    .map(file => `${year}-${month}-${file.slice(0, 2)}`)
    .sort()
}

/**
 * 扫描数据集下全部年份目录，返回升序年份字符串（如 2020、2021）。
 * 目录不存在时返回空数组。
 */
export async function listDataYears(): Promise<string[]> {
  if (!await fs.pathExists(DATA_DIR))
    return []
  const entries = await fs.readdir(DATA_DIR)
  return entries
    .filter(name => /^\d{4}$/.test(name) && fs.statSync(resolve(DATA_DIR, name)).isDirectory())
    .sort()
}

/**
 * 扫描数据集下全部日文件，返回升序日期键（YYYY-MM-DD）。
 * 直接遍历 年/月/日 三级目录，跳过月归档文件。
 */
export async function listAllDailyFiles(): Promise<string[]> {
  const years = await listDataYears()
  const keys: string[] = []
  for (const year of years) {
    const yearDir = resolve(DATA_DIR, year)
    const monthEntries = await fs.readdir(yearDir)
    for (const month of monthEntries.filter(name => /^\d{2}$/.test(name))) {
      const monthDir = resolve(yearDir, month)
      if (!fs.statSync(monthDir).isDirectory())
        continue
      const dayEntries = await fs.readdir(monthDir)
      for (const day of dayEntries.filter(name => /^\d{2}\.json$/.test(name)))
        keys.push(`${year}-${month}-${day.slice(0, 2)}`)
    }
  }
  return keys.sort()
}

/**
 * 从本地日文件聚合整月数据（升序裸数组，不含额外包装）。
 * 每个日文件均校验其日期键与归属月份一致，避免串月污染。
 */
export async function collectMonthImages(monthKey: string): Promise<ImageInfoFull[]> {
  const dateKeys = await listDailyFiles(monthKey)
  const images: ImageInfoFull[] = []
  for (const dateKey of dateKeys) {
    if (!dateKey.startsWith(`${monthKey}-`))
      throw new Error(`聚合越界：${dateKey} 不属于 ${monthKey}`)
    const data = await fs.readJson(resolveDataPath(dateKey)) as ImageInfoFull
    if (!data.urlLink)
      throw new Error(`日文件数据无效：${dateKey}`)
    images.push(data)
  }
  return images
}

/** 月归档稳定序列化：2 空格缩进 + 末尾换行（与日文件口径一致）。 */
export function stringifyMonthly(images: ImageInfoFull[]): string {
  return `${JSON.stringify(images, null, 2)}\n`
}

/**
 * 幂等固化月归档：从本地日文件聚合后写入 public/data/YYYY/MM.json。
 *
 * 仅用于历史月份（当月仍在逐日新增，不固化）；无任何日文件的月份抛错，
 * 避免生成空归档。内容一致则跳过，不一致才落盘。
 * @returns 是否实际写入
 */
export async function writeMonthlyArchive(monthKey: string): Promise<{ wrote: boolean, count: number }> {
  const images = await collectMonthImages(monthKey)
  if (images.length === 0)
    throw new Error(`${monthKey} 无日文件可固化`)
  const targetPath = resolveMonthlyPath(monthKey)
  const content = stringifyMonthly(images)
  if (await fs.pathExists(targetPath) && (await fs.readFile(targetPath, 'utf-8')) === content)
    return { wrote: false, count: images.length }
  await fs.outputFile(targetPath, content)
  return { wrote: true, count: images.length }
}
