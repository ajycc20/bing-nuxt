import type { ImageInfoFull } from '~/types'

interface UseImageInfoOptions {
  api: string
  key?: string
}

interface UseImageInfoReturn {
  /** 已校验归一化的壁纸数据；无有效数据时为 null */
  image: Ref<ImageInfoFull | null>
  avatarUrl: Ref<string>
  copyright: Ref<string>
  /** 是否正在请求（首屏或刷新） */
  pending: Ref<boolean>
  /** 请求失败（网络/服务端错误）；脏数据不计入，仅表现为空数据 */
  error: ReturnType<typeof useFetch>['error']
  refresh: () => Promise<void>
}

// 首页数据获取：SSR 直出当日壁纸，客户端复用 payload。
// 通过 transform 在数据进入状态前完成运行时校验与归一化，
// 脏数据（缺 urlLink 等）一律归为 null，避免渲染坏链。
export function useImageInfo(options: UseImageInfoOptions): UseImageInfoReturn {
  const { data, error, pending, refresh } = useFetch<ImageInfoFull | null>(options.api, {
    key: options.key,
    transform: raw => normalizeWallImage(raw),
    // transform 后无有效数据即为 null；不再用一个伪造的默认对象
    default: () => null,
  })

  const avatarUrl = computed(() => data.value?.urlLink || '')
  const copyright = computed(() => data.value?.copyright || '')

  return {
    image: data,
    avatarUrl,
    copyright,
    pending,
    error,
    refresh,
  }
}
