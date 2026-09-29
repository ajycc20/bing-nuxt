import { vRippleNav } from '~/directives/ripple-nav'

/**
 * Nuxt 默认不自动扫描 directives/ 目录，这里全端显式注册。
 * 指令只在 mounted 绑定点击行为，SSR 阶段无副作用。
 */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('ripple-nav', vRippleNav)
})
