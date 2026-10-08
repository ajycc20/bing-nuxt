const STORAGE_KEY = 'bing-daily-favorites'

/**
 * 收藏（localStorage 持久化，仅前端）：
 * toggle 返回切换后的状态；调用方负责爱心粒子与 toast 反馈。
 */
export function useFavorites() {
  const keys = useState<string[]>('favorites', () => [])

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      keys.value = raw ? (JSON.parse(raw) as string[]) : []
    }
    catch {
      keys.value = []
    }
  }

  onMounted(() => {
    if (!keys.value.length)
      read()
  })

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keys.value))
    }
    catch {
      // 隐私模式等场景静默失败
    }
  }

  function has(key: string) {
    return keys.value.includes(key)
  }

  function toggle(key: string) {
    const liked = has(key)
    keys.value = liked ? keys.value.filter(k => k !== key) : [...keys.value, key]
    persist()
    return !liked
  }

  return { keys, has, toggle }
}

/**
 * 收藏爱心粒子：在指定屏幕坐标爆发 7 颗爱心。
 */
export function heartBurst(x: number, y: number) {
  for (let i = 0; i < 7; i++) {
    const p = document.createElement('span')
    p.className = 'heart-p'
    const angle = -Math.PI / 2 + (i - 3) * 0.42 + (Math.random() * 0.3 - 0.15)
    const dist = 55 + Math.random() * 45
    p.style.left = `${x}px`
    p.style.top = `${y}px`
    p.style.setProperty('--hx', `${Math.cos(angle) * dist}px`)
    p.style.setProperty('--hy', `${Math.sin(angle) * dist}px`)
    p.style.setProperty('--hr', `${Math.random() * 90 - 45}deg`)
    p.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="#ff6ec4"><path d="M12 21s-7.5-4.6-10-9.2C.4 8.5 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.6h4C14.9 6.1 16.3 5 18.3 5 21.7 5 23.6 8.5 22 11.8 19.5 16.4 12 21 12 21Z"/></svg>'
    document.body.appendChild(p)
    setTimeout(() => p.remove(), 1000)
  }
}
