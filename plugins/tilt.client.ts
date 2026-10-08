/**
 * 3D 倾斜：指针在 .tilt 卡片上移动时产生轻微透视旋转，离开回弹。
 * 每次页面切换后重新绑定（卡片可能随页面重新挂载）。
 */
export default defineNuxtPlugin((nuxtApp) => {
  function bindCard(card: HTMLElement) {
    if (card.dataset.tiltBound)
      return
    card.dataset.tiltBound = '1'

    card.addEventListener('pointermove', (ev) => {
      if (card.classList.contains('shuffling'))
        return
      const rect = card.getBoundingClientRect()
      const px = (ev.clientX - rect.left) / rect.width - 0.5
      const py = (ev.clientY - rect.top) / rect.height - 0.5
      card.style.transform
        = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateY(-4px)`
    })

    card.addEventListener('pointerleave', () => {
      card.style.transform = ''
    })
  }

  function bindAll(root: ParentNode = document) {
    root.querySelectorAll<HTMLElement>('.tilt').forEach(bindCard)
  }

  bindAll()
  nuxtApp.hook('page:finish', () => bindAll())
})
