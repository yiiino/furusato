import { defineConfig } from 'vite'

// 静的ファイルを直接開いても動くよう、ビルド時に単一の通常スクリプトにする。
export default defineConfig({
  base:'./',
  build:{modulePreload:false},
  plugins:[{name:'offline-preview',apply:'build',transformIndexHtml(html){
    return html.replace('type="module" crossorigin','defer').replace('rel="stylesheet" crossorigin','rel="stylesheet"')
  }}]
})
