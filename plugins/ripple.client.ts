/**
 * 全局点击水珠反馈：所有 .btn/.round-btn/.icon-btn/.cat-pill/.pg/.strip-arrow
 * 点击时在元素内生成水波纹，逻辑与原型 splash() 一致。
 * 导航链接（.dock-link、NuxtLink）使用独立波纹转场，不在此处理。
 */
export default defineNuxtPlugin(() => {
  const SELECTOR = '.btn,.round-btn,.icon-btn,.cat-pill,.pg,.strip-arrow'

  document.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null
    const el = target?.closest<HTMLElement>(SELECTOR)
    if (!el || el.classList.contains('dock-link'))
      return
    if ((el as HTMLButtonElement).disabled)
      return

    const rect = el.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 1.15
    const dot = document.createElement('span')
    dot.className = 'ripple-dot'
    dot.style.width = `${size}px`
    dot.style.height = `${size}px`
    dot.style.left = `${ev.clientX - rect.left - size / 2}px`
    dot.style.top = `${ev.clientY - rect.top - size / 2}px`

    const cs = getComputedStyle(el)
    if (cs.position === 'static')
      el.style.position = 'relative'
    if (cs.overflow === 'visible')
      el.style.overflow = 'hidden'

    el.appendChild(dot)
    setTimeout(() => dot.remove(), 700)
  })
})
