<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()
const { locale, changeLocale } = useLocale()
const { toast } = useToast()

const links = [
  {
    to: '/',
    label: 'nav.home',
    svg: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  },
  {
    to: '/gallery',
    label: 'nav.gallery',
    svg: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  },
  {
    to: '/calendar',
    label: 'nav.calendar',
    svg: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  },
  {
    to: '/random',
    label: 'nav.random',
    svg: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  },
  {
    to: '/about',
    label: 'nav.about',
    svg: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  },
]

function isActive(to: string) {
  if (to === '/')
    return route.path === '/'
  return route.path.startsWith(to)
}

/* Dock 滚动隐藏：下滑超过 260px 隐藏，上滑或回顶显示 */
const hidden = ref(false)
let lastY = 0

function onScroll() {
  const y = window.scrollY
  hidden.value = y > 260 && y > lastY
  lastY = y
}

if (import.meta.client) {
  window.addEventListener('scroll', onScroll, { passive: true })
  onUnmounted(() => window.removeEventListener('scroll', onScroll))
}

/* 移动端抽屉 */
const menuOpen = ref(false)

watch(() => route.path, () => {
  menuOpen.value = false
})

/* 语言与搜索 */
const targetCode = computed(() => (locale.value === 'en' ? 'zh-CN' : 'en'))
const targetLabel = computed(() => (locale.value === 'en' ? '中' : 'EN'))

function toggleLang() {
  changeLocale(targetCode.value)
}

function onSearch() {
  if (route.path.startsWith('/gallery')) {
    const input = document.querySelector<HTMLInputElement>('.filter-search')
    if (input) {
      input.focus()
      input.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
  }
  toast(t('dock.searchHint'), 'bell')
}
</script>

<template>
  <div class="dock-wrap">
    <nav class="dock" :class="{ hide: hidden }" :aria-label="t('nav.primary')">
      <NuxtLink v-ripple-nav to="/" class="brand">
        <span class="logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.5-3.5L9 20" />
          </svg>
        </span>
        <span class="brand-text">
          <b>{{ t('dock.brandName') }}</b>
          <small>BING DAILY</small>
        </span>
      </NuxtLink>

      <div class="dock-nav" :class="{ open: menuOpen }">
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          v-ripple-nav
          :to="link.to"
          class="dock-link"
          :class="{ active: isActive(link.to) }"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="link.svg" />
          {{ t(link.label) }}
        </NuxtLink>
      </div>

      <div class="dock-tools">
        <button type="button" class="icon-btn" :title="t('dock.searchTitle')" :aria-label="t('dock.searchTitle')" @click="onSearch">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>
        <button type="button" class="icon-btn lang-btn" :title="t('langSwitcher.label')" :aria-label="t('langSwitcher.label')" @click="toggleLang">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18" />
          </svg>
          <span class="lang-label">{{ targetLabel }}</span>
        </button>
        <button
          type="button"
          class="icon-btn dock-burger"
          :class="{ on: menuOpen }"
          :aria-label="t('dock.menu')"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.dock-wrap {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  width: min(1080px, calc(100% - 28px));
}

.dock {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--r-pill);
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  box-shadow: var(--sh-glass);
  transition: transform .5s var(--ease-spring), opacity .4s;
}

.dock.hide {
  transform: translateY(-130%);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px 6px 8px;
  margin-right: 4px;
}

.logo {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: conic-gradient(from 210deg, var(--pink), var(--violet), var(--cyan), var(--pink));
  box-shadow: 0 6px 18px -4px rgba(155, 107, 255, .8), inset 0 1px 0 rgba(255, 255, 255, .6);
  flex: none;
}

.brand b {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -.01em;
}

.brand small {
  display: block;
  font-size: 10px;
  color: var(--ink-3);
  letter-spacing: .14em;
  font-weight: 600;
}

.dock-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.dock-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: var(--r-pill);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-2);
  transition: color .35s, background .35s;
  white-space: nowrap;
}

.dock-link svg {
  width: 17px;
  height: 17px;
  transition: transform .45s var(--ease-spring);
}

.dock-link:hover {
  color: var(--ink);
}

.dock-link:hover svg {
  transform: translateY(-2px) scale(1.12);
}

.dock-link.active {
  color: #fff;
  background: linear-gradient(135deg, rgba(255, 110, 196, .9), rgba(120, 115, 245, .9));
  box-shadow: 0 8px 22px -8px rgba(255, 110, 196, .8), inset 0 1px 0 rgba(255, 255, 255, .5);
}

.dock-link:active {
  transform: scale(.92);
}

.dock-tools {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 6px;
  padding-left: 10px;
  border-left: 1px solid rgba(255, 255, 255, .15);
}

.icon-btn {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--ink-2);
  transition: all .4s var(--ease-spring);
}

.icon-btn:hover {
  background: rgba(255, 255, 255, .14);
  color: #fff;
  transform: translateY(-2px);
}

.icon-btn:active {
  transform: scale(.85);
}

.icon-btn svg {
  width: 18px;
  height: 18px;
}

.lang-btn {
  overflow: hidden;
}

.lang-label {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, rgba(255, 110, 196, .85), rgba(120, 115, 245, .85));
  opacity: 0;
  transform: scale(.5);
  transition: all .4s var(--ease-spring);
}

.lang-btn:hover .lang-label {
  opacity: 1;
  transform: none;
}

.lang-btn:hover svg {
  opacity: 0;
}

.dock-burger {
  display: none;
}

@media (max-width: 760px) {
  .dock-nav {
    position: fixed;
    top: 84px;
    left: 14px;
    right: 14px;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    padding: 14px;
    border-radius: var(--r);
    background: rgba(28, 22, 60, .9);
    border: 1px solid var(--glass-border);
    backdrop-filter: blur(26px);
    -webkit-backdrop-filter: blur(26px);
    transform: translateY(-14px) scale(.96);
    opacity: 0;
    pointer-events: none;
    transition: all .4s var(--ease-spring);
    transform-origin: top right;
  }

  .dock-nav.open {
    opacity: 1;
    transform: none;
    pointer-events: auto;
  }

  .dock-link {
    justify-content: center;
  }

  .dock-burger {
    display: grid;
  }

  .brand-text small {
    display: none;
  }
}
</style>
