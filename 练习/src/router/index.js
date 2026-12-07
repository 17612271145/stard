import { createRouter, createWebHistory } from 'vue-router'
import { currentUser } from '../stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      // 登录页：bare 布局，不套侧边栏与顶栏
      component: () => import('../views/LoginView.vue'),
      meta: { title: '登录', bare: true },
    },
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { title: '首页概览' },
    },
    {
      path: '/chat',
      name: 'chat',
      // 文本传输：一次性返回完整回复
      component: () => import('../views/ChatView.vue'),
      meta: { title: '文本传输' },
    },
    {
      path: '/stream',
      name: 'stream',
      // 流式传输：页面留白，后续补充逻辑
      component: () => import('../views/StreamView.vue'),
      meta: { title: '流式传输' },
    },
    {
      path: '/image-gen',
      name: 'image-gen',
      // 文生图：页面骨架就绪，生成逻辑待补充
      component: () => import('../views/ImageGenView.vue'),
      meta: { title: '文生图' },
    },
    {
      path: '/text-to-speech',
      name: 'text-to-speech',
      // 文本转语音：经本地代理调用火山方舟 Seed Audio 1.5 音频生成 API
      component: () => import('../views/TextToSpeechView.vue'),
      meta: { title: '文本转语音' },
    },
    {
      path: '/photo-words',
      name: 'photo-words',
      // 拍照记单词：页面骨架就绪，识别与生词逻辑待补充
      component: () => import('../views/PhotoWordsView.vue'),
      meta: { title: '拍照记单词' },
    },
  ],
})

/** 路由守卫：未登录只能访问登录页；已登录访问登录页自动回首页 */
router.beforeEach((to) => {
  const logged = Boolean(currentUser.value)
  if (!logged && to.path !== '/login') return { path: '/login' }
  if (logged && to.path === '/login') return { path: '/' }
})

export default router
