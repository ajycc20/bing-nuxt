<script setup lang="ts">
import type { AboutStats } from '~/types'

definePageMeta({
  layout: 'default',
})

const { t } = useI18n()

// 归档壁纸数与年跨度改为运行时真实统计：服务端从构建期日期清单实时计算
const { data: aboutStats } = await useFetch<AboutStats>('/api/about-stats', {
  key: 'about-stats',
})

// 年跨度：完整年数后若还有余月，追加「+」表示「6 年多」
const yearsLabel = computed(() => {
  const stats = aboutStats.value
  if (!stats || stats.count === 0)
    return '0'
  const start = stats.startDate
  const end = stats.endDate
  const startMD = Number(start.slice(5, 7) + start.slice(8, 10))
  const endMD = Number(end.slice(5, 7) + end.slice(8, 10))
  const hasRemainder = start.slice(5) !== end.slice(5) && endMD > startMD
  return `${stats.years}${hasRemainder ? '+' : ''}`
})

const stats = computed(() => [
  { num: aboutStats.value ? String(aboutStats.value.count) : '-', lab: t('about.statCount') },
  { num: yearsLabel.value, lab: t('about.statYears') },
  { num: t('about.statUhdNum'), lab: t('about.statUhd') },
  { num: t('about.statLangNum'), lab: t('about.statLang') },
])

const features = computed(() => [
  { icon: 'i-material-symbols:wb-sunny-outline-rounded', title: t('about.feat1Title'), body: t('about.feat1Body') },
  { icon: 'i-material-symbols:hd-rounded', title: t('about.feat2Title'), body: t('about.feat2Body') },
  { icon: 'i-material-symbols:copyright', title: t('about.feat3Title'), body: t('about.feat3Body') },
  { icon: 'i-material-symbols:cloud-off-outline-rounded', title: t('about.feat4Title'), body: t('about.feat4Body') },
  { icon: 'i-material-symbols:translate-rounded', title: t('about.feat5Title'), body: t('about.feat5Body') },
  { icon: 'i-material-symbols:responsive-layout-rounded', title: t('about.feat6Title'), body: t('about.feat6Body') },
])

const milestones = computed(() => [
  { year: '2009', title: t('about.tl1Title'), body: t('about.tl1Body') },
  { year: '2014', title: t('about.tl2Title'), body: t('about.tl2Body') },
  { year: '2024', title: t('about.tl3Title'), body: t('about.tl3Body') },
  { year: '2026', title: t('about.tl4Title'), body: t('about.tl4Body') },
])

const stack = ['Nuxt 4', 'Vue 3', 'UnoCSS', '@vueuse', '@nuxtjs/i18n', 'PWA', 'Vercel']

useSiteSeo({
  title: computed(() => t('about.title')),
  description: computed(() => t('about.description')),
})
</script>

<template>
  <section class="page-view">
    <div class="container">
      <div class="reveal in about-hero">
        <span class="ey">{{ t('about.ey') }}</span>
        <h1>{{ t('about.headTitle1') }}<br>{{ t('about.headTitle2') }}</h1>
        <p>{{ t('about.headBody') }}</p>
      </div>

      <div class="stats">
        <div v-for="s in stats" :key="s.lab" class="glass reveal in stat">
          <div class="num">
            {{ s.num }}
          </div>
          <div class="lab">
            {{ s.lab }}
          </div>
        </div>
      </div>

      <div class="reveal in section-title">
        <div>
          <h2>{{ t('about.featuresTitle') }}</h2>
          <div class="sub">
            {{ t('about.featuresSub') }}
          </div>
        </div>
      </div>
      <div class="feat-grid">
        <div v-for="f in features" :key="f.title" class="glass reveal in tilt feat-cell">
          <span class="fi"><span :class="f.icon" /></span>
          <div>
            <h3>{{ f.title }}</h3>
            <p>{{ f.body }}</p>
          </div>
        </div>
      </div>

      <div class="section-title reveal in">
        <div>
          <h2>{{ t('about.timelineTitle') }}</h2>
          <div class="sub">
            {{ t('about.timelineSub') }}
          </div>
        </div>
      </div>
      <div class="timeline">
        <div v-for="m in milestones" :key="m.year" class="reveal in t-item">
          <time>{{ m.year }}</time>
          <h3>{{ m.title }}</h3>
          <p>{{ m.body }}</p>
        </div>
      </div>

      <div class="section-title reveal in">
        <div>
          <h2>{{ t('about.stackTitle') }}</h2>
          <div class="sub">
            {{ t('about.stackSub') }}
          </div>
        </div>
      </div>
      <div class="reveal in stack">
        <span v-for="s in stack" :key="s">{{ s }}</span>
      </div>

      <div class="glass reveal in disclaim">
        <h3><span class="i-material-symbols:favorite-outline" />{{ t('about.disclaimTitle') }}</h3>
        <p>{{ t('about.disclaimBody') }}</p>
      </div>

      <footer class="mini-footer">
        <span>{{ t('about.footerName') }}</span>
        <a href="https://github.com/ajycc20" target="_blank" rel="noopener noreferrer">
          <span class="i-grommet-icons:github" />ajycc20
        </a>
      </footer>
    </div>
  </section>
</template>
