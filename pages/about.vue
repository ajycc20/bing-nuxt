<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const { t } = useI18n()

useSiteSeo({
  title: computed(() => t('about.title')),
  description: computed(() => t('about.description')),
})
</script>

<template>
  <div class="px-4 py-20 flex flex-col min-h-screen items-center justify-center from-black/80 to-black/90 bg-gradient-to-b">
    <div class="p-8 border border-white/20 rounded-2xl bg-white/10 max-w-md w-full shadow-xl animate-fade-in backdrop-blur-sm">
      <h1 class="text-4xl text-white font-bold font-serif mb-8 text-center">
        {{ t('about.aboutMe') }}
      </h1>

      <div class="mb-10 flex flex-col items-center">
        <div class="animate-slide-up mb-6 border-4 border-white/20 rounded-full h-40 w-40 shadow-lg overflow-hidden">
          <img
            src="https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=anime%20style%20girl%20with%20sunflowers%20in%20sunshine%2C%20positive%20expression%2C%20colorful%2C%20vibrant%20lighting%2C%20high%20quality%2C%20detailed%20features&image_size=square_hd"
            alt="Avatar"
            class="h-full w-full transition-transform duration-700 object-cover hover:scale-110"
          >
        </div>
        <h2 class="animate-slide-up text-2xl text-white font-serif mb-2" style="animation-delay: 0.2s">
          ajycc20
        </h2>
        <p class="animate-slide-up text-gray-300" style="animation-delay: 0.3s">
          {{ t('about.frontendDev') }}
        </p>
      </div>

      <div class="mb-8 space-y-4">
        <a
          href="https://github.com/ajycc20"
          target="_blank"
          rel="noopener noreferrer"
          class="group animate-slide-up p-4 rounded-lg flex gap-3 transition-all duration-300 items-center hover:bg-white/20"
          style="animation-delay: 0.4s"
        >
          <div class="rounded-full bg-white/10 flex h-10 w-10 transition-colors items-center justify-center group-hover:bg-white/20">
            <div class="i-grommet-icons:github text-gray-300 h-5 w-5 transition-colors group-hover:text-white" />
          </div>
          <span class="text-white">{{ t('about.github') }}</span>
          <div class="i-material-symbols:open-in-new text-gray-400 ml-auto h-4 w-4 transition-colors group-hover:text-gray-300" />
        </a>

        <a
          href="mailto:ajycc20@qq.com"
          class="group animate-slide-up p-4 rounded-lg flex gap-3 transition-all duration-300 items-center hover:bg-white/20"
          style="animation-delay: 0.5s"
        >
          <div class="rounded-full bg-white/10 flex h-10 w-10 transition-colors items-center justify-center group-hover:bg-white/20">
            <div class="i-material-symbols:mail text-gray-300 h-5 w-5 transition-colors group-hover:text-white" />
          </div>
          <span class="text-white">ajycc20@qq.com</span>
          <div class="i-material-symbols:open-in-new text-gray-400 ml-auto h-4 w-4 transition-colors group-hover:text-gray-300" />
        </a>
      </div>

      <div class="animate-slide-up mt-10 pt-6 border-t border-white/20" style="animation-delay: 0.6s">
        <h3 class="text-lg text-white font-medium mb-4 text-center">
          {{ t('about.aboutProject') }}
        </h3>
        <p class="text-gray-400 leading-relaxed text-center">
          {{ t('about.p1') }}
          <br><br>
          {{ t('about.p2') }}
          <br><br>
          {{ t('about.p3') }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 0.8s ease-out forwards;
}

.animate-slide-up {
  animation: slideUp 0.8s ease-out forwards;
  opacity: 0;
}
</style>
