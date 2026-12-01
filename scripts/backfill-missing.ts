import type { ImageInfoFull } from '~/types'
import { resolve } from 'node:path'
import process from 'node:process'
import { kv } from '@vercel/kv'
/**
 * 一次性历史缺口回填脚本
 *
 * 数据来源：第三方归档 Zhu-junwei/bing-wallpaper-archive（zh-CN 单市场，2016-03 起）。
 * 该归档仅含 6 字段（enddate/url/urlbase/copyright/copyrightlink/title），
 * 且其 enddate 直接等于「展示日期」（经实测核对，非标准 API 的次日语义）。
 *
 * 回填范围：
 *   - 2023-12 全月 31 天（本站历史永久缺失）
 *   - 2025-02-03（本站当日缺采）
 *
 * 处理规则：
 *   - 相对地址统一拼 https://cn.bing.com；
 *   - 为与全站记录形态一致，标准图规整为 _1920x1080.jpg，UHD 为 _UHD.jpg&qlt=100；
 *   - 缺失的 Bing 字段补中性默认值，绝不臆造数字 ID；
 *   - 写入前逐条 HTTP 校验图片可访问，任一失败则中止，不写半截数据；
 *   - 已存在的日期键默认跳过（--force 可覆盖）；
 *   - 默认 dry-run，仅校验与打印；必须显式传 --write 才真正写 KV。
 *
 * 运行：
 *   pnpm tsx scripts/backfill-missing.ts            # dry-run，只校验
 *   pnpm tsx scripts/backfill-missing.ts --write    # 真正回填
 *   pnpm tsx scripts/backfill-missing.ts --write --force
 *
 * 凭据：从环境读取 KV_REST_API_URL / KV_REST_API_TOKEN（.env 自动加载）。
 */
import fs from 'fs-extra'

const BING_DOMAIN = 'https://cn.bing.com'
const WALL_INDEX_KEY = 'wall:index'
const WALL_DATES_KEY = 'wall:dates'

/** 第三方数据目录（工作临时区，不入库）：运行前通过 THIRDPARTY_DIR 指定 */
const THIRDPARTY_DIR = process.env.THIRDPARTY_DIR ?? ''
if (!THIRDPARTY_DIR)
  throw new Error('未设置 THIRDPARTY_DIR：请指向第三方归档数据目录（可在 .env 中配置）')
const SOURCES = ['2023-12-all.json', '2025-02-03.json']

const FETCH_TIMEOUT_MS = 8000

interface ThirdPartyImage {
  enddate: string
  url: string
  urlbase: string
  copyright: string
  copyrightlink: string
  title: string
}

/** enddate(yyyyMMdd) -> 日期键(yyyy-MM-dd) */
function toDateKey(enddate: string): string {
  if (!/^\d{8}$/.test(enddate))
    throw new Error(`非法 enddate：${enddate}`)
  return `${enddate.slice(0, 4)}-${enddate.slice(4, 6)}-${enddate.slice(6, 8)}`
}

/**
 * 将第三方记录转换为本站 ImageInfoFull。
 * 以 urlbase（裸 ID）为基准，规整出与全站一致的标准图 / UHD 地址。
 */
function toImageFull(img: ThirdPartyImage, dateKey: string): ImageInfoFull {
  const base = img.urlbase.startsWith('http')
    ? img.urlbase
    : `${BING_DOMAIN}${img.urlbase}`

  return {
    // —— 第三方真实提供的 6 字段 ——
    startdate: dateKey,
    fullstartdate: '',
    enddate: img.enddate,
    url: `${img.urlbase}_1920x1080.jpg`,
    urlbase: img.urlbase,
    copyright: img.copyright,
    copyrightlink: img.copyrightlink,
    title: img.title,
    // —— 缺失字段的中性默认值（不臆造） ——
    quiz: '',
    wp: false,
    hsh: '',
    drk: 0,
    top: 0,
    bot: 0,
    hs: [],
    // —— 站点派生字段 ——
    urlLink: `${base}_1920x1080.jpg`,
    UHDUrlLink: `${base}_UHD.jpg&qlt=100`,
    imageKey: dateKey,
  }
}

/** HTTP 校验图片可访问（跟随跳转，要求 image/*） */
async function checkImage(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: 'follow',
    })
    if (!res.ok)
      return false
    return res.headers.get('content-type')?.startsWith('image/') ?? false
  }
  catch {
    return false
  }
}

async function main(): Promise<void> {
  const write = process.argv.includes('--write')
  const force = process.argv.includes('--force')

  // 1. 读取并转换全部记录
  const records = new Map<string, ImageInfoFull>()
  for (const file of SOURCES) {
    const json = await fs.readJson(resolve(THIRDPARTY_DIR, file)) as { images: ThirdPartyImage[] }
    for (const img of json.images ?? []) {
      const dateKey = toDateKey(img.enddate)
      if (records.has(dateKey))
        throw new Error(`源数据内日期键重复：${dateKey}`)
      records.set(dateKey, toImageFull(img, dateKey))
    }
  }
  console.log(`[load] 共解析 ${records.size} 条待回填记录`)

  // 2. 写入前逐条校验图片（标准图 + UHD 均须可访问）
  const sortedKeys = [...records.keys()].sort()
  for (const dateKey of sortedKeys) {
    const data = records.get(dateKey)!
    const [stdOk, uhdOk] = await Promise.all([
      checkImage(data.urlLink),
      checkImage(data.UHDUrlLink),
    ])
    if (!stdOk || !uhdOk)
      throw new Error(`图片校验失败 ${dateKey}：标准图=${stdOk} UHD=${uhdOk}，中止回填`)
  }
  console.log('[check] 全部记录的标准图与 UHD 链接均可访问')

  // 3. 探测已存在的日期键
  if (!force) {
    for (const dateKey of sortedKeys) {
      const score = await kv.zscore(WALL_INDEX_KEY, dateKey)
      if (score !== null) {
        records.delete(dateKey)
        console.log(`[skip] ${dateKey} 已存在，跳过（--force 可覆盖）`)
      }
    }
  }

  if (records.size === 0) {
    console.log('[done] 无需写入的记录')
    return
  }

  // 4. 打印 dry-run / 执行写入
  for (const dateKey of [...records.keys()].sort())
    console.log(`  ${dateKey}  ${records.get(dateKey)!.title}  |  ${records.get(dateKey)!.copyright}`)

  if (!write) {
    console.log(`[dry-run] 以上 ${records.size} 条待写入；确认无误后追加 --write 执行`)
    return
  }

  for (const [dateKey, data] of records) {
    const score = Number(dateKey.replaceAll('-', ''))
    // fullstartdate 为空，不写反查 hash；仅维护本体 + 两个索引
    await kv.pipeline()
      .set(dateKey, data)
      .zadd(WALL_INDEX_KEY, { score, member: dateKey })
      .sadd(WALL_DATES_KEY, dateKey)
      .exec()
    console.log(`[write] ${dateKey} 写入完成`)
  }

  console.log(`[done] 回填 ${records.size} 条完成`)
}

main().catch((error) => {
  console.error('[fatal] 回填失败：', error)
  process.exit(1)
})
