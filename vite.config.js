import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 默认构建：普通多文件 dist（可托管到 GitHub Pages）
// 单文件构建：npm run build:single —— 产出一个 index.html，双击即可离线使用（对齐原项目使用习惯）
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: './',
    plugins: [vue(), ...(single ? [viteSingleFile()] : [])],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      assetsInlineLimit: single ? 100000000 : 4096
    },
    server: {
      port: 5173,
      open: false
    }
  }
})
