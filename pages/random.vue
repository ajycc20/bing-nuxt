<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

definePageMeta({
  layout: 'default',
})

// 首图在页面 setup 顶层 await：SSR 直出并写入 payload，客户端复用，
// 服务端与客户端首图一致，不存在 hydration mismatch
const { data } = await useFetch<ImageInfoFull>('/api/random', {
  key: 'randomImage',
})

const { t } = useI18n()

// 随机结果不稳定，禁止搜索引擎收录，避免与详情页重复内容竞争
useSiteSeo({
  title: computed(() => t('random.title')),
  description: computed(() => t('random.description')),
  image: computed(() => data.value ? getPreviewSrc(data.value) : ''),
  noindex: true,
})

// 客户端"预取一张、点击即换"
const { switching, nextImage } = useRandomPrefetch(data)

// 轻提示
const { toast } = useToast()

// 已看过的历史（首图 SSR 时不预置，避免客户端水合不一致）
const history = ref<ImageInfoFull[]>([])

const cardEl = ref<HTMLElement | null>(null)

async function shuffle() {
  if (switching.value)
    return
  cardEl.value?.classList.remove('shuffling')
  // 强制重排后重新触发翻转动画
  void cardEl.value?.offsetWidth
  cardEl.value?.classList.add('shuffling')
  await nextImage()
  history.value = [data.value!, ...history.value.filter(img => (img.imageKey || img.urlLink) !== (data.value?.imageKey || data.value?.urlLink))].slice(0, 12)
  toast(t('random.shuffled'))
}

// 自动播放：开启后每 4 秒自动换一张
const autoPlay = ref(false)
const { pause, resume } = useIntervalFn(() => {
  if (!switching.value)
    void shuffle()
}, 4000, { immediate: false })

function toggleAuto() {
  autoPlay.value = !autoPlay.value
  if (autoPlay.value) {
    resume()
    toast(t('random.autoOn'))
  }
  else {
    pause()
    toast(t('random.autoOff'))
  }
}

// 收藏
const { has, toggle } = useFavorites()
const isLiked = computed(() => Boolean(data.value?.imageKey) && has(data.value!.imageKey!))

function onFav(ev: MouseEvent) {
  if (!data.value?.imageKey)
    return
  toggle(data.value.imageKey)
  const target = ev.currentTarget as HTMLElement
  const r = target.getBoundingClientRect()
  heartBurst(r.left + r.width / 2, r.top + r.height / 2)
  toast(has(data.value.imageKey) ? t('detail.favoriteAdded') : t('detail.favoriteRemoved'))
}

function downloadHref() {
  return `/download/${data.value?.imageKey || ''}`
}

const placeName = computed(() => (data.value?.copyright || '').split(' (')[0])
</script>

<template>
  <section class="page-view">
    <div class="container">
      <div class="r-wrap">
        <div class="page-head reveal in" style="text-align:center">
          <span class="ey">{{ t('random.ey') }}</span>
          <h1>{{ t('random.headTitle') }}</h1>
          <p style="margin:0 auto">
            {{ t('random.headBody') }}
          </p>
        </div>

        <div class="reveal in r-stage">
          <div ref="cardEl" class="tilt r-card">
            <div class="rc-img">
              <img v-if="data" :src="getResizedImageUrl(data, '1366x768')" alt="">
            </div>
            <div class="rc-veil" />
            <div class="rc-body">
              <h3>{{ data?.title || '' }}</h3>
              <p>
                <span class="i-material-symbols:location-on-outline-rounded" />
                {{ placeName }}
              </p>
            </div>
          </div>
        </div>

        <div class="reveal in r-controls">
          <button type="button" class="btn cyan" :disabled="switching" @click="shuffle">
            <span class="i-material-symbols:casino-rounded" />
            {{ switching ? t('random.switching') : t('random.next') }}
          </button>
          <span class="toggle" :class="{ on: autoPlay }" @click="toggleAuto">
            <span class="track"><i /></span>{{ t('random.autoPlay') }}
          </span>
          <button
            type="button"
            class="round-btn fav-btn"
            :class="{ liked: isLiked }"
            :title="t('detail.favorite')"
            @click="onFav"
          >
            <span :class="isLiked ? 'i-material-symbols:favorite' : 'i-material-symbols:favorite-outline'" />
          </button>
          <a
            class="round-btn"
            :href="downloadHref()"
            target="_blank"
            rel="noopener"
            :title="t('detail.download')"
            @click="toast(t('detail.downloadStart'))"
          >
            <span class="i-material-symbols:download-rounded" />
          </a>
          <NuxtLink
            v-if="data?.imageKey"
            class="round-btn"
            :to="`/date/${data.imageKey}`"
            :title="t('random.viewDetail')"
          >
            <span class="i-material-symbols:open-in-full-rounded" />
          </NuxtLink>
        </div>

        <div class="reveal in r-history">
          <h3>{{ t('random.historyTitle') }}</h3>
          <div class="r-hist-track">
            <template v-if="history.length">
              <NuxtLink
                v-for="img in history"
                :key="img.imageKey || img.urlLink"
                :to="`/date/${img.imageKey}`"
              >
                <img :src="getResizedImageUrl(img, '320x180')" :title="img.title || ''" alt="">
              </NuxtLink>
            </template>
            <span v-else style="color:var(--ink-3);font-size:13px">{{ t('random.historyEmpty') }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
