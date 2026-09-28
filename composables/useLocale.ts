export const LOCALE_COOKIE_KEY = 'i18n_locale'

const SUPPORTED_LOCALES = ['zh-CN', 'en'] as const
type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/**
 * 界面语言管理：读取浏览器语言、持久化选择、切换语言。
 *
 * 模块自带的 detectBrowserLanguage 已关闭（SSR 恒出 zh-CN，避免 ISR
 * 按 Cookie/Accept-Language 分化），因此语言选择的 Cookie 由此处手动维护。
 */
export function useLocale() {
  // 使用注入的全局 Composer，而不是 useI18n()：本 composable 既被组件
  // setup 调用，也被客户端插件（此时没有当前组件实例）调用，而 vue-i18n
  // 的 useI18n() 要求必须存在当前组件实例，否则会抛错
  const { locale, setLocale } = useNuxtApp().$i18n

  const localeCookie = useCookie<string | null>(LOCALE_COOKIE_KEY, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  // 仅按“语言子标签”匹配：zh* → zh-CN，en* → en；其余回退 zh-CN
  function detectBrowserLocale(): SupportedLocale {
    const languages = (() => {
      if (import.meta.client) {
        const list = navigator.languages?.length ? [...navigator.languages] : [navigator.language]
        return list.filter(Boolean)
      }
      return []
    })()

    for (const raw of languages) {
      const subtag = raw.toLowerCase().split('-')[0]
      if (subtag === 'zh')
        return 'zh-CN'
      if (subtag === 'en')
        return 'en'
    }
    return 'zh-CN'
  }

  async function changeLocale(code: string) {
    if (!isSupportedLocale(code) || code === locale.value)
      return
    // 先写 Cookie 再切换：setLocale 负责懒加载对应语言包并响应式更新界面
    localeCookie.value = code
    await setLocale(code)
  }

  /**
   * 客户端初始化：优先读已保存的 Cookie，否则按浏览器语言检测并切换。
   * 默认 zh-CN 时无需切换，仅补写 Cookie 以固化选择。
   */
  async function initLocale() {
    const target = isSupportedLocale(localeCookie.value)
      ? localeCookie.value
      : detectBrowserLocale()

    if (target !== locale.value)
      await changeLocale(target)
    else if (localeCookie.value !== target)
      localeCookie.value = target
  }

  return {
    locale,
    changeLocale,
    initLocale,
    isSupportedLocale,
  }
}
