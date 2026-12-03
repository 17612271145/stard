import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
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
  ],
})

export default router
