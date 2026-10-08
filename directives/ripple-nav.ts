import type { DirectiveBinding } from 'vue'

/**
 * v-ripple-nav="'目标路径'" 或 v-ripple-nav（目标取绑定元素 href）
 * 点击链接时：从触点扩散全屏渐变波纹 → 波纹铺满后跳转 → 波纹消散。
 * 中键/Cmd/Ctrl/Shift 点击与非左键直接放行，保留浏览器原生行为。
 */
const RIPPLE_MS = 620
const OUT_MS = 520

function expand(x: number, y: number): Promise<HTMLDivElement> {
  const size = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) * 2.2
  const layer = document.createElement('div')
  layer.className = 'transition-ripple'
  layer.style.width = `${size}px`
  layer.style.height = `${size}px`
  layer.style.left = `${x - size / 2}px`
  layer.style.top = `${y - size / 2}px`
  document.body.appendChild(layer)

  return layer
    .animate(
      [{ transform: 'scale(0)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: RIPPLE_MS, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' },
    )
    .finished
    .then(() => layer)
}

function fadeOut(layer: HTMLDivElement) {
  layer
    .animate(
      [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.15)', opacity: 0 }],
      { duration: OUT_MS, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
    )
    .finished
    .then(() => layer.remove())
}

export const vRippleNav = {
  mounted(el: HTMLElement, binding: DirectiveBinding<string | undefined>) {
    el.addEventListener('click', async (ev: MouseEvent) => {
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey)
        return
      if (ev.defaultPrevented)
        return

      const target = binding.value ?? el.getAttribute('href') ?? undefined
      if (!target)
        return
      if (target === useRoute().path) {
        ev.preventDefault()
        return
      }

      ev.preventDefault()

      const layer = await expand(ev.clientX, ev.clientY)
      await navigateTo(target)

      requestAnimationFrame(() => requestAnimationFrame(() => fadeOut(layer)))
    })
  },
}
