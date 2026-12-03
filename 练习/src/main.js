import 'element-plus/dist/index.css'
import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

const app = createApp(App)
app.use(router)

/**
 * 等待首次路由导航完成（守卫重定向、异步组件加载）后再挂载应用：
 * 避免 App.vue 在 route 尚为初始路径「/」时先渲染出首页布局，造成刷新登录页闪现首页。
 */
await router.isReady()
app.mount('#app')
