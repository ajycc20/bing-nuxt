<template>
  <div class="min-h-screen flex flex-col items-center justify-center px-4 py-16">
    <div class="max-w-md w-full bg-white/10 backdrop-blur-sm rounded-2xl p-8 shadow-lg border border-white/20">
      <h1 class="text-4xl font-serif font-bold mb-6 text-center text-white">关于我</h1>
      
      <div class="flex flex-col items-center mb-8">
        <div class="w-32 h-32 rounded-full overflow-hidden mb-4">
          <img 
            src="https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=anime%20style%20girl%20with%20sunflowers%20in%20sunshine%2C%20positive%20expression%2C%20colorful%2C%20vibrant%20lighting%2C%20high%20quality%2C%20detailed%20features&image_size=square_hd" 
            alt="Avatar" 
            class="w-full h-full object-cover"
          />
        </div>
        <h2 class="text-2xl font-serif text-white">ajycc20</h2>
        <p class="text-gray-300 mt-2">前端开发者</p>
      </div>
      
      <div class="space-y-4">
        <a 
          href="https://github.com/ajycc20" 
          target="_blank" 
          rel="noopener noreferrer"
          class="flex items-center gap-3 p-3 rounded-lg hover:bg-white/20 transition-colors group"
        >
          <Icon name="github" class="w-6 h-6 text-gray-300 group-hover:text-white transition-colors" />
          <span class="text-white">Github主页</span>
        </a>
        
        <a 
          href="mailto:ajycc20@qq.com" 
          class="flex items-center gap-3 p-3 rounded-lg hover:bg-white/20 transition-colors group"
        >
          <Icon name="mail" class="w-6 h-6 text-gray-300 group-hover:text-white transition-colors" />
          <span class="text-white">ajycc20@qq.com</span>
        </a>
      </div>
      
      <div class="mt-8 pt-6 border-t border-white/20">
        <p class="text-center text-gray-400">
          这个项目展示了 Bing 每日壁纸，希望你喜欢！
        </p>
      </div>
    </div>
  </div>
</template>