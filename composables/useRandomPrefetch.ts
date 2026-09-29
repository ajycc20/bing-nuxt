import type { Ref } from 'vue'
import type { ImageInfoFull } from '~/types'

// 近期已展示壁纸记录上限：仅用于换图时避免短期重复，无需无限保留
const RECENT_LIMIT = 30
// 预取时为避开重复的最大尝试次数；超过后接受最后一张，避免极端情况下拉不到图
const MAX_FETCH_ATTEMPTS = 8

interface UseRandomPrefetchReturn {
  switching: Ref<boolean>
  nextImage: () => Promise<void>
}

// random 页"预取一张、点击即换"逻辑（纯客户端）。
// 首图 SSR 直出由页面自身的顶层 await useFetch 负责，本函数只管理后续换图：
// 后台预取下一张并预加载图片，点击时消费已就绪结果，零等待切换。
export function useRandomPrefetch(current: Ref<ImageInfoFull | null | undefined>): UseRandomPrefetchReturn {
  // 已预取、等待消费的下一张（null 表示尚无就绪结果）
  const prefetched = ref<ImageInfoFull | null>(null)
  // 是否正在后台预取
  const prefetching = ref(false)
  // 点击换图但预取尚未完成时进入等待态
  const switching = ref(false)
  // 进行中的预取 Promise，供点击时 await，避免重复发起
  let pendingFetch: Promise<ImageInfoFull | null> | null = null

  // 近期已展示壁纸的 imageKey，预取时避开，防止连续重复。
  // 用 Set 去重，并额外排除"当前正在展示"的图，避免快速连点时再次拉到上一张。
  const recentKeys = ref<Set<string>>(new Set())
  const keyOf = (image: ImageInfoFull) => image.imageKey || image.urlLink

  // 预加载图片二进制：换图前把图取回缓存，点击时可零等待显示。
  // 加载失败不影响换图逻辑（浏览器换图时会再次尝试）。
  function preloadImage(url: string) {
    const img = new Image()
    img.src = url
  }

  function markShown(image: ImageInfoFull) {
    recentKeys.value.add(keyOf(image))
    if (recentKeys.value.size > RECENT_LIMIT) {
      // 超出上限时丢弃最早记录，保留最近 RECENT_LIMIT 条
      const arr = [...recentKeys.value]
      recentKeys.value = new Set(arr.slice(arr.length - RECENT_LIMIT))
    }
  }

  // 当前需要排除的键：近期已展示 + 当前正在展示的图
  function isExcluded(image: ImageInfoFull): boolean {
    return recentKeys.value.has(keyOf(image))
      || (current.value != null && keyOf(image) === keyOf(current.value))
  }

  // 拉取一张不与近期重复的随机壁纸；服务端 SRANDMEMBER 本身随机，
  // 客户端仅做短期去重，重复即丢弃重拉。
  // 全部尝试都撞重复时返回 null（而不是强行返回重复图），由调用方稍后重试。
  async function fetchFresh(): Promise<ImageInfoFull | null> {
    for (let attempt = 0; attempt < MAX_FETCH_ATTEMPTS; attempt++) {
      const image = await $fetch<ImageInfoFull>('/api/random')
      if (!image?.urlLink) {
        return null
      }
      if (!isExcluded(image)) {
        return image
      }
    }
    return null
  }

  // 后台预取下一张：拉数据与预加载图片并行，就绪后放入队列。
  // 预取失败不抛错，下一轮换图会重新触发。
  async function prefetch() {
    if (prefetching.value || prefetched.value) {
      return
    }
    prefetching.value = true
    // 与 nextImage 共用同一个 Promise，避免并发点击时重复请求
    if (!pendingFetch) {
      pendingFetch = fetchFresh()
    }
    try {
      const image = await pendingFetch
      if (image) {
        // 预加载的 URL 必须与卡片实际展示 URL 一致（同尺寸派生图），
        // 浏览器缓存才能在换图时命中；尺寸必须是 Bing 支持的标准档位，
        // 非标尺寸会 404 并返回占位图。
        preloadImage(getResizedImageUrl(image, '1366x768'))
        prefetched.value = image
      }
    }
    catch {
      // 静默失败：保留空队列，下次换图时回退为即时拉取
    }
    finally {
      prefetching.value = false
      pendingFetch = null
    }
  }

  // 换一张：优先消费已预取结果（图片已在缓存，零等待）；
  // 若预取尚未完成则等待当前预取结束，期间展示加载态。
  async function nextImage() {
    if (switching.value) {
      return
    }
    switching.value = true
    try {
      let next = prefetched.value
      // 队列空时等待进行中的预取；若预取结果也为空（连续撞重复），再即时补试一轮
      if (!next) {
        if (!pendingFetch) {
          pendingFetch = fetchFresh()
        }
        try {
          next = await pendingFetch
        }
        catch {
          next = null
        }
        if (!next) {
          try {
            next = await fetchFresh()
          }
          catch {
            next = null
          }
        }
      }
      if (!next) {
        return
      }
      markShown(next)
      current.value = next
      prefetched.value = null
      // 消费后立即在后台预取下一张
      void prefetch()
    }
    finally {
      switching.value = false
    }
  }

  // 首屏 hydration 完成后记录首图并预取下一张，
  // 不与首屏主图争抢带宽
  onMounted(() => {
    if (current.value?.urlLink) {
      markShown(current.value)
    }
    void prefetch()
  })

  return {
    switching,
    nextImage,
  }
}
