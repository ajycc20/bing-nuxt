/**
 * 滚动入场：.reveal 元素进入视口时加 .in；延迟通过 .d1~.d4 实现。
 * 页面切换后重新观察新页面中的元素。
 */
export default defineNuxtPlugin((nuxtApp) => {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in')
          io.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
  )

  function observeAll() {
    document.querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el))
  }

  observeAll()
  nuxtApp.hook('page:finish', () => observeAll())
})
