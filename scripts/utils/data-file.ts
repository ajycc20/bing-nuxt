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
