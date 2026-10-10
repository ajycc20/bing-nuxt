/**
 * 关于页统计清单构建脚本（纯本地文件，不访问 KV）
 *
 * 生产环境部署在 Vercel，serverless 函数运行时无法枚举 public 目录，
 * 故在构建期扫描 public/data 下全部日文件，把日期键清单固化到
 * server/data/dates.json（Nitro server assets，随函数打包）。
 * 运行时由 /api/about-stats 读取该清单、实时计算壁纸总数与年跨度，
 * 数字随每日入库自动更新，不再依赖手工写死的文案。
 *
 * 清单为升序裸数组，单条约 12 字节，整体仅几十 KB。
 *
 * 用法：
 *   pnpm build:about-manifest   扫描并写入 server/data/dates.json
 */
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import fs from 'fs-extra'
import { listAllDailyFiles } from '~/scripts/utils/data-file'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MANIFEST_PATH = resolve(ROOT_DIR, 'server', 'data', 'dates.json')

async function main(): Promise<void> {
  const dateKeys = await listAllDailyFiles()
  const content = `${JSON.stringify(dateKeys, null, 2)}\n`

  const existed = await fs.pathExists(MANIFEST_PATH)
  if (existed && (await fs.readFile(MANIFEST_PATH, 'utf-8')) === content) {
    console.log(`[skip] 统计清单未变化：${dateKeys.length} 个日期`)
    return
  }

  await fs.outputFile(MANIFEST_PATH, content)
  console.log(`[write] 统计清单已生成：${dateKeys.length} 个日期 → server/data/dates.json`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
