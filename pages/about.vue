<template>
  <div class="min-h-screen flex flex-col items-center justify-center px-4 py-20 bg-gradient-to-b from-black/80 to-black/90">
    <div class="max-w-md w-full bg-white/10 backdrop-blur-sm rounded-2xl p-8 shadow-xl border border-white/20 animate-fade-in">
      <h1 class="text-4xl font-serif font-bold mb-8 text-center text-white">关于我</h1>
      
      <div class="flex flex-col items-center mb-10">
        <div class="w-40 h-40 rounded-full overflow-hidden mb-6 border-4 border-white/20 shadow-lg animate-slide-up">
          <img 
            src="https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=anime%20style%20girl%20with%20sunflowers%20in%20sunshine%2C%20positive%20expression%2C%20colorful%2C%20vibrant%20lighting%2C%20high%20quality%2C%20detailed%20features&image_size=square_hd" 
            alt="Avatar" 
            class="w-full h-full object-cover transition-transform duration-700 hover:scale-110"
          />
        </div>
        <h2 class="text-2xl font-serif text-white mb-2 animate-slide-up" style="animation-delay: 0.2s">ajycc20</h2>
        <p class="text-gray-300 animate-slide-up" style="animation-delay: 0.3s">前端开发者</p>
      </div>
      
      <div class="space-y-4 mb-8">
        <a 
          href="https://github.com/ajycc20" 
          target="_blank" 
          rel="noopener noreferrer"
          class="flex items-center gap-3 p-4 rounded-lg hover:bg-white/20 transition-all duration-300 group animate-slide-up" 
          style="animation-delay: 0.4s"
        >
          <div class="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors">
            <div class="i-material-symbols:github w-5 h-5 text-gray-300 group-hover:text-white transition-colors" />
          </div>
          <span class="text-white">Github主页</span>
          <div class="i-material-symbols:open-in-new w-4 h-4 text-gray-400 ml-auto group-hover:text-gray-300 transition-colors" />
        </a>
        
        <a 
          href="mailto:ajycc20@qq.com" 
          class="flex items-center gap-3 p-4 rounded-lg hover:bg-white/20 transition-all duration-300 group animate-slide-up" 
          style="animation-delay: 0.5s"
        >
          <div class="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors">
            <div class="i-material-symbols:mail w-5 h-5 text-gray-300 group-hover:text-white transition-colors" />
          </div>
          <span class="text-white">ajycc20@qq.com</span>
          <div class="i-material-symbols:open-in-new w-4 h-4 text-gray-400 ml-auto group-hover:text-gray-300 transition-colors" />
        </a>
      </div>
      
      <div class="mt-10 pt-6 border-t border-white/20 animate-slide-up" style="animation-delay: 0.6s">
        <h3 class="text-lg font-medium text-white mb-4 text-center">关于项目</h3>
        <p class="text-center text-gray-400 leading-relaxed">
          这个项目展示了 Bing 每日壁纸，希望你喜欢！
          <br><br>
          项目使用 Nuxt.js 4 框架开发，支持每日壁纸展示、随机壁纸和画廊功能。
          <br><br>
          感谢你的访问！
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