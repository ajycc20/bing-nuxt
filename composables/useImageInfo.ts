interface UseImageInfoOptions {
  api: string
  key?: string
}

// 首页数据获取：SSR 直出当日壁纸，客户端复用 payload。
// 数据结构的兜底与容错在 T2.5 统一处理。
export function useImageInfo(options: UseImageInfoOptions) {
  const { data, refresh } = useFetch(options.api, {
    key: options.key,
    default: () => ({ urlLink: '', copyright: '' }),
  })

  const avatarUrl = computed(() => data.value?.urlLink || '')
  const copyright = computed(() => data.value?.copyright || '')

  return {
    avatarUrl,
    copyright,
    refresh,
  }
}
