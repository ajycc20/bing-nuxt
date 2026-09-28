// 客户端语言检测：SSR/ISR 恒出默认 zh-CN，挂载后按已保存的 Cookie
// 或浏览器语言就地切换（no_prefix 不刷新页面）。检测在 app:mounted 后执行，
// 不阻塞首屏渲染与水合；切换后界面文本与 <html lang> 一并更新。
export default defineNuxtPlugin((nuxtApp) => {
  const { locale, initLocale } = useLocale()

  // no_prefix 模式下模块不自动管理 <html lang>（仅 strictSeo/路由模式会），
  // 这里让它随当前语言响应式更新，与 zh-CN / en-US BCP-47 标签保持一致
  useHead({
    htmlAttrs: {
      lang: computed(() => (locale.value === 'en' ? 'en-US' : 'zh-CN')),
    },
  })

  // 延迟到挂载后再做检测：若在插件 setup 阶段就发起异步切换，可能与用户
  // 在水合完成瞬间的手动点击竞态，把刚切走的语言又被检测结果覆盖回来
  nuxtApp.hook('app:mounted', () => {
    void initLocale()
  })
})
