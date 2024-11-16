interface UseImageInfoOptions {
  api: string
  key?: string
  useCache?: boolean
}

export function useImageInfo(options: UseImageInfoOptions) {
  const { api, useCache = false } = options

  const getCachedImage = () => {
    if (process.client) {
      const cached = localStorage.getItem('preloadedImage')
      if (cached) {
        return JSON.parse(cached)
      }
    }
    return null
  }

  const {
    data,
    refresh,
  } = useFetch(api, {
    key: options.key,
    default: () => ({ urlLink: '', copyright: '' }),
    transform: (response) => {
      if (useCache && getCachedImage()) {
        return getCachedImage()
      }
      return response
    },
  })

  const avatarUrl = computed(() => data.value?.urlLink || '')
  const copyright = computed(() => data.value?.copyright || '')

  return {
    avatarUrl,
    copyright,
    refresh,
  }
}
